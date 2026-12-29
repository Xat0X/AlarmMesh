# MIT License
#
# Copyright (c) 2026 Xat0X
#
# Permission is hereby granted, free of charge, to any person obtaining a copy
# of this software and associated documentation files (the "Software"), to deal
# in the Software without restriction, including without limitation the rights
# to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
# copies of the Software, and to permit persons to whom the Software is
# furnished to do so, subject to the following conditions:
#
# The above copyright notice and this permission notice shall be included in all
# copies or substantial portions of the Software.
#
# THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
# IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
# FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
# AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
# LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
# OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
# SOFTWARE.

"""Observe local smoke states and optionally dispatch explicitly configured actions."""

from homeassistant.const import Platform
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryError
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.helpers.storage import Store

from .automation import NotificationStore
from .const import CONF_SOURCE_ENTITY_IDS
from .groups import GroupStore
from .hazards import migrate_pair_selections
from .matter import is_co_source
from .panel import PanelController, async_prepare
from .runtime import (
    AlarmMeshConfigEntry,
    AlarmMeshRuntimeData,
    source_status_from_state,
)
from .status import SourceStatus, evaluate_status
from .zwave import invalid_source as invalid_zwave_source

PLATFORMS = (Platform.BINARY_SENSOR, Platform.SENSOR)


async def async_setup_entry(hass: HomeAssistant, entry: AlarmMeshConfigEntry) -> bool:
    """Subscribe before taking the initial snapshot, without yielding in between."""
    migrate_pair_selections(hass, entry)
    sources = tuple(entry.options.get(CONF_SOURCE_ENTITY_IDS, ()))
    runtime = AlarmMeshRuntimeData(sources, {}, evaluate_status(()))
    entry.runtime_data = runtime
    entry.async_on_unload(runtime.async_clear_listeners)

    def interpret(entity_id, state):
        # Invalid old selections must not reinterpret Matter CO as smoke.
        return (
            SourceStatus.UNKNOWN
            if is_co_source(hass, entity_id) or invalid_zwave_source(hass, entity_id)
            else source_status_from_state(hass, entity_id, state)
        )

    @callback
    def async_source_changed(event: Event[EventStateChangedData]) -> None:
        """Update only the selected source whose local state changed."""
        runtime.source_statuses[event.data["entity_id"]] = interpret(
            event.data["entity_id"], event.data["new_state"]
        )
        runtime.async_set_result(evaluate_status(runtime.source_statuses.values()))
        runtime.async_notify_observers()

    if sources:
        entry.async_on_unload(
            async_track_state_change_event(hass, sources, async_source_changed)
        )

    # All of setup above and this snapshot run in one event-loop turn. The
    # listener is already installed, so changes cannot fall into a setup gap.
    runtime.source_statuses.update(
        (entity_id, interpret(entity_id, hass.states.get(entity_id)))
        for entity_id in sources
    )
    runtime.result = evaluate_status(runtime.source_statuses.values())
    try:
        await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
        # The pinned HA version may log a platform failure without raising it
        # from async_forward_entry_setups. Disabled entities still initialize
        # their platform, so readiness is independent of entity subscriptions.
        if runtime.initialized_platforms != set(PLATFORMS):
            raise ConfigEntryError("Could not set up both AlarmMesh overview platforms")
        runtime.panel = PanelController(hass, entry, await async_prepare(hass))
        await runtime.panel.async_start()
    except Exception:
        if runtime.panel is not None:
            await runtime.panel.async_close()
        await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
        # HA runs async_on_unload callbacks when entry setup fails as well.
        raise
    return True


async def async_unload_entry(hass: HomeAssistant, entry: AlarmMeshConfigEntry) -> bool:
    """Remove entities before HA stops sources and clears entry runtime data."""
    panel = entry.runtime_data.panel
    if panel is not None:
        await panel.async_pause()
    try:
        unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    except Exception:
        if panel is not None:
            panel.hub.publish()
        raise
    if unloaded and entry.runtime_data.panel is not None:
        await entry.runtime_data.panel.async_close()
    elif panel is not None:
        panel.hub.publish()  # Keep actions paused after a failed teardown.
    return unloaded


async def async_remove_entry(hass: HomeAssistant, entry: AlarmMeshConfigEntry) -> None:
    """Remove only this entry's organizational groups on explicit entry deletion."""
    await GroupStore(hass, entry.entry_id).store.async_remove()
    await NotificationStore(hass, entry.entry_id).store.async_remove()
    for purpose in (
        "receipts",
        "co",
        "water",
        "heat",
        "gas",
        "level",
        "manual",
        "selftest",
        "maintenance",
        "activity",
        "reminders",
        "matter_sources",
        "phone_evidence",
        "care",
        "device_reports",
        "alert_texts",
        "climate",
        "climate_visibility",
        "climate_display",
        "incident_review",
    ):
        await Store(hass, 1, f"alarmmesh.{purpose}.{entry.entry_id}").async_remove()
