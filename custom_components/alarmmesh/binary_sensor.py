"""Read-only combined smoke report from the existing runtime result."""

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass,
    BinarySensorEntity,
)
from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.event import (
    async_track_state_change_event,
    async_track_state_report_event,
)

from .custom_inputs import CLASSES, SUBENTRY, bacchus_fault_input, evaluate_input
from .entity import AlarmMeshEntity
from .runtime import AlarmMeshConfigEntry, can_map_reading
from .status import SmokeStatus


async def async_setup_entry(
    hass: HomeAssistant,
    entry: AlarmMeshConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Add the overview and explicitly defined read-only detector inputs."""
    async_add_entities([AlarmMeshSmokeSensor(entry)])
    added = set()

    @callback
    def sync_inputs(change, changed_entry):
        if changed_entry is not entry:
            return
        for key, sub in entry.subentries.items():
            if sub.subentry_type == SUBENTRY and key not in added:
                added.add(key)
                async_add_entities([CustomAlarmInput(sub)], config_subentry_id=key)
        added.intersection_update(entry.subentries)

    entry.async_on_unload(
        async_dispatcher_connect(hass, SIGNAL_CONFIG_ENTRY_CHANGED, sync_inputs)
    )
    sync_inputs(None, entry)
    entry.runtime_data.initialized_platforms.add(Platform.BINARY_SENSOR)


class CustomAlarmInput(BinarySensorEntity):
    """Publish only explicit alarm and recovery readings from one registered input."""

    _attr_should_poll = False

    def __init__(self, sub):
        self._rule = sub.data
        self._attr_name = f"AlarmMesh {sub.title}"
        self._attr_unique_id = sub.subentry_id
        self._attr_device_class = CLASSES[self._rule["kind"]]
        self._attr_is_on = None
        self._watched = ()
        self._subscriptions = []

    async def async_added_to_hass(self):
        self.async_on_remove(
            self.hass.bus.async_listen(
                er.EVENT_ENTITY_REGISTRY_UPDATED, self._registry_update
            )
        )
        self.async_on_remove(self._unwatch)
        self._bind()

    @callback
    def _registry_update(self, event):
        if any(
            key in self._watched
            for key in (event.data.get("entity_id"), event.data.get("old_entity_id"))
        ) or (
            (changed := er.async_get(self.hass).async_get(event.data["entity_id"]))
            and changed.id in (self._rule["source"], self._rule.get("fault"))
        ):
            self._bind()

    @callback
    def _unwatch(self):
        for unsubscribe in self._subscriptions:
            unsubscribe()
        self._subscriptions.clear()

    @callback
    def _source(self):
        entity = er.async_get(self.hass).async_get(self._rule["source"])
        if can_map_reading(
            self.hass, entity, self._rule["kind"], self._rule["mode"]
        ) and (self._rule.get("fault") == bacchus_fault_input(self.hass, entity)):
            return entity
        return None

    @callback
    def _bind(self):
        entity = self._source()
        watched = (entity.entity_id,) if entity else ()
        if entity and (fault_id := self._rule.get("fault")):
            watched += (er.async_get(self.hass).async_get(fault_id).entity_id,)
        if watched != self._watched:
            self._unwatch()
            self._watched = watched
            self._attr_is_on = None
            if watched:
                self._subscriptions.append(
                    async_track_state_change_event(
                        self.hass, watched, self._state_update
                    )
                )
            if len(watched) == 2:
                self._subscriptions.append(
                    async_track_state_report_event(
                        self.hass, watched[0], self._state_update
                    )
                )
        self._observe(self.hass.states.get(watched[0]) if watched else None)

    @callback
    def _state_update(self, event):
        if not self._source():
            self._bind()
            return
        if self._watched and event.data["entity_id"] == self._watched[0]:
            self._observe(event.data["new_state"])
        elif self._watched:
            self._observe(self.hass.states.get(self._watched[0]))

    @callback
    def _observe(self, state):
        if state and len(self._watched) == 2:
            fault = self.hass.states.get(self._watched[1])
            if (
                not fault
                or fault.state != "off"
                or fault.attributes.get("restored")
                or state.last_reported < fault.last_changed
            ):
                state = None
        self._attr_is_on = evaluate_input(self._rule, state, self._attr_is_on)
        self._attr_available = self._attr_is_on is not None
        self.async_write_ha_state()


class AlarmMeshSmokeSensor(AlarmMeshEntity, BinarySensorEntity):
    """Indeterminate smoke is unavailable, never an explicit no-smoke report."""

    _attr_device_class = BinarySensorDeviceClass.SMOKE
    _attr_translation_key = "smoke"

    def __init__(self, entry: AlarmMeshConfigEntry) -> None:
        super().__init__(entry, "smoke")

    @property
    def available(self) -> bool:
        """A smoke report stays available even when other sources are missing."""
        return self._runtime.result.smoke_status is not SmokeStatus.INDETERMINATE

    @property
    def is_on(self) -> bool | None:
        """Return only the existing combined report, without recalculating it."""
        smoke = self._runtime.result.smoke_status
        if smoke is SmokeStatus.INDETERMINATE:
            return None
        return smoke is SmokeStatus.SMOKE_REPORTED
