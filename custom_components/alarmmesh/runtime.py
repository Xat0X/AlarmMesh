"""Entry-owned, in-memory observations of selected Home Assistant sources."""

import re
from dataclasses import dataclass, field
from functools import lru_cache
from typing import TYPE_CHECKING

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import (
    STATE_OFF,
    STATE_ON,
    STATE_UNAVAILABLE,
    STATE_UNKNOWN,
    Platform,
)
from homeassistant.core import CALLBACK_TYPE, State, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from . import matter
from .catalog import recognize
from .catalog_data import CATALOG
from .custom_inputs import allowed_input, custom_definition, device_has_owner
from .hazards import is_profile_source, mqtt_model_profile, mqtt_profile, native_water
from .hazards import is_water_leak_source as is_water_leak_source
from .status import SourceStatus, StatusResult

if TYPE_CHECKING:
    from .panel import PanelController


@dataclass(slots=True)
class AlarmMeshRuntimeData:
    """Selected IDs and their latest interpretation, never persisted."""

    source_entity_ids: tuple[str, ...]
    source_statuses: dict[str, SourceStatus]
    result: StatusResult
    initialized_platforms: set[Platform] = field(default_factory=set)
    _listeners: set[CALLBACK_TYPE] = field(default_factory=set, init=False, repr=False)
    _observers: set[CALLBACK_TYPE] = field(default_factory=set, init=False, repr=False)
    panel: PanelController | None = field(default=None, init=False, repr=False)

    @callback
    def async_add_observer(self, listener: CALLBACK_TYPE) -> CALLBACK_TYPE:
        """Observe each source change, including unchanged aggregate results."""
        self._observers.add(listener)
        return lambda: self._observers.discard(listener)

    @callback
    def async_notify_observers(self) -> None:
        for listener in tuple(self._observers):
            listener()

    @callback
    def async_add_listener(self, listener: CALLBACK_TYPE) -> CALLBACK_TYPE:
        """Subscribe to changed results for this runtime only."""
        self._listeners.add(listener)

        @callback
        def unsubscribe() -> None:
            self._listeners.discard(listener)

        return unsubscribe

    @callback
    def async_set_result(self, result: StatusResult) -> None:
        """Publish a changed calculation without recalculating in entities."""
        if result == self.result:
            return
        self.result = result
        for listener in tuple(self._listeners):
            listener()

    @callback
    def async_clear_listeners(self) -> None:
        """Release remaining result subscriptions on teardown or failed setup."""
        self._listeners.clear()
        self._observers.clear()


type AlarmMeshConfigEntry = ConfigEntry[AlarmMeshRuntimeData]


def valid_source_ref(value: object) -> bool:
    """Validate a stored reference even when the selected device is offline."""
    return (
        isinstance(value, str)
        and len(value) <= 255
        and re.fullmatch(r"(?:binary_sensor|sensor)\.[a-z0-9_]+", value) is not None
    )


# Only reviewed exceptions to Home Assistant's smoke device class.
_MQTT_SMOKE_PROPERTIES = {
    (entry["vendor"].casefold(), model.casefold(), domain): tuple(properties)
    for entry in CATALOG["entries"]
    for domain, properties in entry.get("mqtt_smoke_properties", {}).items()
    for model in (entry["model"], f"{entry['description']} ({entry['model']})")
}


def mqtt_source_parts(entity, device, *, reviewed_only=False) -> tuple[str, str] | None:
    """Match a Z2M source property and extract its discovery base topic."""
    if not entity or entity.platform != "mqtt" or not device:
        return None
    properties = _MQTT_SMOKE_PROPERTIES.get(
        (
            (device.manufacturer or "").casefold(),
            (device.model_id or device.model or "").casefold(),
            entity.domain,
        ),
        (),
    )
    if not reviewed_only and entity.domain == "binary_sensor":
        properties = (*properties, "smoke")
    if not properties:
        return None
    ids = [
        value.removeprefix("zigbee2mqtt_")
        for domain, value in device.identifiers
        if domain == "mqtt" and value.startswith("zigbee2mqtt_")
    ]
    if len(ids) != 1:
        return None
    for prop in properties:
        prefix = f"{ids[0]}_{prop}_"
        if entity.unique_id.startswith(prefix) and (
            base := entity.unique_id[len(prefix) :]
        ):
            return ids[0], base
    return None


def co_only_mqtt_device(hass, entity):
    """Keep auxiliary sensors of reviewed CO-only models out of smoke selection."""
    if not entity or entity.platform != "mqtt" or not entity.device_id:
        return False
    device = dr.async_get(hass).async_get(entity.device_id)
    if not device or not device_has_owner(device, entity.config_entry_id):
        return False
    model = (device.model_id or device.model or "").casefold()
    vendor = (device.manufacturer or "").casefold()
    if vendor == "nous":
        return model in {"e12", "carbon monoxide alarm (e12)"}
    if vendor == "sunricher":
        return model in {"sr-zg9060b-cs", "smart carbon monoxide alarm (sr-zg9060b-cs)"}
    return vendor == "heiman" and model in {
        "hs1ca-e",
        "hs1ca-e-plus",
        "smart carbon monoxide alarm (hs1ca-e)",
        "smart carbon monoxide alarm (hs1ca-e-plus)",
    }


def is_local_co_alarm(hass, entity) -> bool:
    """Use the integration's native CO class and local device identity."""
    if definition := custom_definition(hass, entity):
        return definition["kind"] == "co"
    if mqtt_profile(hass, entity, "co"):
        return True
    if (
        not entity
        or entity.disabled_by
        or entity.domain != "binary_sensor"
        or entity.original_device_class != "carbon_monoxide"
        or entity.entity_category is not None
        or not entity.config_entry_id
        or not entity.device_id
    ):
        return False
    device = dr.async_get(hass).async_get(entity.device_id)
    if not device or not device_has_owner(device, entity.config_entry_id):
        return False
    if entity.platform == "matter":
        return matter.is_contract(entity, "co")
    if entity.platform == "mqtt":
        profile = mqtt_model_profile(device)
        if profile and isinstance(profile[4].get("co"), list):
            # A different CO-looking property on a paired detector is not a third input.
            return False
        identifiers = [
            value.removeprefix("zigbee2mqtt_")
            for domain, value in device.identifiers
            if domain == "mqtt" and value.startswith("zigbee2mqtt_")
        ]
        if identifiers:
            if len(identifiers) != 1:
                return False
            prefix = f"{identifiers[0]}_carbon_monoxide_"
            return entity.unique_id.startswith(prefix) and len(entity.unique_id) > len(
                prefix
            )
    return True


def incompatible_smoke_source(hass, entity, state):
    """Non-smoke identity survives user overrides and old saved smoke selections."""
    excluded = {
        "carbon_monoxide",
        "carbon_dioxide",
        "moisture",
        "heat",
        "gas",
        "safety",
    }
    return bool(
        (
            entity
            and (
                entity.original_device_class in excluded
                or entity.device_class in excluded
            )
        )
        or (state and state.attributes.get("device_class") in excluded)
        or matter.is_contract(entity, "co")
        or matter.is_contract(entity, "interconnect_co")
        or co_only_mqtt_device(hass, entity)
        or any(mqtt_profile(hass, entity, kind) for kind in ("water", "level", "co"))
    )


def is_reviewed_mqtt_source(hass, entity) -> bool:
    """Accept an enabled, reviewed source on its own registered MQTT device."""
    if (
        not entity
        or entity.domain not in {"sensor", "binary_sensor"}
        or entity.platform != "mqtt"
        or entity.disabled_by
        or not entity.device_id
    ):
        return False
    if entity.domain == "binary_sensor" and source_device_class(
        entity, hass.states.get(entity.entity_id)
    ) not in (None, "smoke"):
        return False
    device = dr.async_get(hass).async_get(entity.device_id)
    owner = (
        hass.config_entries.async_get_entry(entity.config_entry_id)
        if entity.config_entry_id
        else None
    )
    return bool(
        device
        and owner
        and owner.domain == "mqtt"
        and device_has_owner(device, entity.config_entry_id)
        and mqtt_source_parts(entity, device, reviewed_only=True)
    )


def source_device_class(entity, state) -> str | None:
    """A registry override takes precedence over the current and original class."""
    return (
        (entity.device_class if entity else None)
        or (state.attributes.get("device_class") if state else None)
        or (entity.original_device_class if entity else None)
    )


@lru_cache(maxsize=256)
def _cataloged_smoke_device(platform, model, vendor):
    return (
        recognize("zigbee2mqtt" if platform == "mqtt" else "zha", model, vendor)
        is not None
    )


def can_map_reading(hass, entity, kind, mode):
    """Keep known hardware contracts and auxiliary signals out of custom rules."""
    if not allowed_input(entity, kind, mode):
        return False
    if entity.platform in ("mqtt", "zha"):
        device = (
            dr.async_get(hass).async_get(entity.device_id) if entity.device_id else None
        )
        if device and (
            _cataloged_smoke_device(
                entity.platform,
                device.model_id or device.model or "",
                device.manufacturer or "",
            )
            or (entity.platform == "mqtt" and mqtt_model_profile(device))
        ):
            return False
    if (path := matter.path(entity)) and path[3] == 92:
        return False
    if entity.platform == "xiaomi_aqara" and entity.original_device_class == "moisture":
        # This gateway initializes the entity to dry before the first probe report.
        return False
    if entity.original_device_class == "moisture" and entity.platform in (
        "ecowitt",
        "homematicip_cloud",
        "yolink",
    ):
        return native_water(hass, entity) and kind == "water"
    if entity.original_device_class == "gas" and entity.platform in (
        "shelly",
        "smartthings",
    ):
        return False
    if kind == "smoke":
        return not is_profile_source(
            hass, entity, "heat"
        ) and not incompatible_smoke_source(
            hass, entity, hass.states.get(entity.entity_id)
        )
    return True


# Keep the last outbound context per source across an entry reload. A
# different device or an independent report is never suppressed.
SOUNDER_CONTEXTS = "alarmmesh_sounder_contexts"


def sounder_echo(hass, source, state):
    context = hass.data.get(SOUNDER_CONTEXTS, {}).get(source)
    return bool(
        context
        and state
        and state.state == "on"
        and context in {state.context.id, state.context.parent_id}
    )


def source_status_from_state(hass, entity_id: str, state: State | None) -> SourceStatus:
    """Translate a cached local state; unexpected values remain unknown."""
    if state is None:
        return SourceStatus.MISSING
    if sounder_echo(hass, entity_id, state):
        return SourceStatus.UNKNOWN
    entity = er.async_get(hass).async_get(entity_id)
    if (
        entity
        and entity.platform == "alarmmesh"
        and (
            (custom_definition(hass, entity) or {}).get("kind") != "smoke"
            or state.attributes.get("restored")
        )
    ):
        return SourceStatus.UNKNOWN
    if incompatible_smoke_source(hass, entity, state):
        return SourceStatus.UNKNOWN
    if entity_id.startswith("sensor."):
        if not is_reviewed_mqtt_source(hass, entity):
            return SourceStatus.UNKNOWN
        return {
            "alarm": SourceStatus.SMOKE_REPORTED,
            "normal": SourceStatus.NO_SMOKE_REPORTED,
            STATE_UNAVAILABLE: SourceStatus.UNREACHABLE,
        }.get(state.state, SourceStatus.UNKNOWN)
    if (
        entity
        and entity.platform == "mqtt"
        and entity.original_device_class != "smoke"
        and state.attributes.get("device_class") != "smoke"
        and entity.device_class != "smoke"
        and not is_reviewed_mqtt_source(hass, entity)
    ):
        return SourceStatus.UNKNOWN
    return {
        STATE_ON: SourceStatus.SMOKE_REPORTED,
        STATE_OFF: SourceStatus.NO_SMOKE_REPORTED,
        STATE_UNKNOWN: SourceStatus.UNKNOWN,
        STATE_UNAVAILABLE: SourceStatus.UNREACHABLE,
    }.get(state.state, SourceStatus.UNKNOWN)


def current_source_status(hass, entity_id: str) -> SourceStatus:
    """Check the observed source again immediately before a decision."""
    return source_status_from_state(hass, entity_id, hass.states.get(entity_id))
