"""Optional words per detector for its active alarm, stored only in local HA storage.

A text belongs to the detector's registry identity. Renaming keeps it; a
replacement device has a new identity and starts without the old words.
"""

import asyncio
import hashlib
import json
import re
from copy import deepcopy

from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store

from .automation import AutomationError
from .hazards import KINDS

MAX_LENGTH = 120
MAX_ITEMS = 512
_CONTROL = re.compile(r"[\x00-\x1f\x7f-\x9f  ]")


def normalize_text(value):
    """One line of plain words; an empty text means the standard alert."""
    if not isinstance(value, str):
        raise AutomationError("alert_text_invalid")
    text = " ".join(_CONTROL.sub(" ", value).split())
    if len(text) > MAX_LENGTH:
        raise AutomationError("alert_text_too_long")
    return text


def _identity(kind, stable, entity):
    pair = stable.startswith("pair:")
    return hashlib.sha256(
        json.dumps(
            [
                kind,
                stable,
                kind if pair else entity.unique_id,
                entity.platform,
                entity.config_entry_id,
                entity.device_id,
            ]
        ).encode()
    ).hexdigest()


class AlertTexts:
    """Keyed by kind and registry ID (or pair key), never by entity_id or name."""

    def __init__(self, hass, entry_id):
        self.hass = hass
        self.store = Store(
            hass, 1, f"alarmmesh.alert_texts.{entry_id}", atomic_writes=True
        )
        self.items = {}
        self.revision = 0
        self.error = None
        self.lock = asyncio.Lock()

    async def load(self):
        try:
            data = await self.store.async_load()
            if data is None:
                return
            items = data.get("items") if isinstance(data, dict) else None
            if (
                set(data) != {"schema", "revision", "items"}
                or data["schema"] != 1
                or type(data["revision"]) is not int
                or data["revision"] < 0
                or not isinstance(items, dict)
                or len(items) > MAX_ITEMS
                or any(
                    not isinstance(key, str)
                    or not isinstance(item, dict)
                    or set(item) != {"identity", "text"}
                    or not re.fullmatch("[a-f0-9]{64}", str(item["identity"]))
                    or not isinstance(item["text"], str)
                    or not item["text"]
                    or normalize_text(item["text"]) != item["text"]
                    for key, item in items.items()
                )
            ):
                raise ValueError
            self.items, self.revision = items, data["revision"]
        except AutomationError, ValueError, OSError, HomeAssistantError:
            # Unreadable words are never guessed; alerts use the standard text.
            self.items, self.error = {}, "alert_text_storage_error"

    def locate(self, panel, kind, ref):
        """Return (storage key, current identity) for a selected detector."""
        registry = er.async_get(self.hass)
        if kind == "smoke":
            entity = registry.async_get(ref)
            if (
                not entity
                or entity.disabled_by
                or ref not in panel.runtime.source_entity_ids
                or panel.linking.capabilities.source_identity_changed(ref)
            ):
                return None, None
            stable = entity.id
        elif kind in KINDS:
            engine = panel.hazards[kind]
            entity = engine.representative(ref)
            if ref not in engine.keys or not engine.matches(self.hass, entity):
                return None, None
            stable = ref
        else:
            return None, None
        return f"{kind}:{stable}", _identity(kind, stable, entity)

    def view(self, panel, kind, ref):
        """None when the detector has no stable identity to keep words for."""
        key, identity = self.locate(panel, kind, ref)
        if key is None:
            return None
        item = self.items.get(key)
        if not item:
            return {"text": "", "current": True}
        return {"text": item["text"], "current": item["identity"] == identity}

    def text(self, panel, kind, ref):
        """The saved words, only while they still belong to this exact detector."""
        view = self.view(panel, kind, ref)
        return view["text"] if view and view["current"] and view["text"] else None

    def snapshot(self):
        return {
            "revision": self.revision,
            "error": self.error,
            "max_length": MAX_LENGTH,
        }

    async def save(self, panel, kind, ref, revision, value):
        text = normalize_text(value)
        if self.error:
            raise AutomationError(self.error)
        async with self.lock:
            if revision != self.revision:
                raise AutomationError("alert_text_changed")
            key, identity = self.locate(panel, kind, ref)
            if key is None:
                raise AutomationError("alert_text_source")
            items = deepcopy(self.items)
            if text:
                items[key] = {"identity": identity, "text": text}
            else:
                items.pop(key, None)
            if len(items) > MAX_ITEMS:
                raise AutomationError("alert_text_invalid")
            payload = {"schema": 1, "revision": self.revision + 1, "items": items}
            try:
                await self.store.async_save(payload)
            except (OSError, HomeAssistantError) as err:
                raise AutomationError("alert_text_storage_error") from err
            self.items, self.revision = items, payload["revision"]
        return self.revision
