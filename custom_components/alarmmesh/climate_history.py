"""On-demand climate trends. Keep the recorder out of live panel subscriptions."""

import asyncio
from datetime import timedelta

from homeassistant.util import dt as dt_util

from .climate import metric_for, sample_value

PERIODS = (24, 168, 720)
MAX_EVENTS = 100


def _series(hass, entity_id, metric, start, end):
    """Read one entity in the recorder worker. Preserve extrema and known gaps."""
    from homeassistant.components.recorder.history import get_significant_states

    width = 600 if end - start <= timedelta(days=1) else 3600
    if end - start > timedelta(days=7):
        width = 7200
    days = {}
    buckets = {}
    count = 0
    total = 0.0
    gap = True
    # Slice dense histories into single days to bound temporary memory.
    cursor = start
    while cursor < end:
        stop = min(end, cursor + timedelta(hours=24))
        rows = get_significant_states(
            hass,
            cursor - timedelta(microseconds=1),
            stop,
            [entity_id],
            include_start_time_state=False,
            significant_changes_only=False,
        )
        for state in rows.get(entity_id, []):
            at = state.last_updated
            if not cursor <= at < stop:
                continue
            value = sample_value(state, metric)
            if value is None:
                gap = True
                continue
            slot = int((at - start).total_seconds() // width)
            point = (int(at.timestamp() * 1000), value, gap)
            group = buckets.get(slot)
            if group is None:
                buckets[slot] = [point, point, point, point, False]
            else:
                group[1] = min(group[1], point, key=lambda p: p[1])
                group[2] = max(group[2], point, key=lambda p: p[1])
                group[3] = point
                group[4] |= gap
            gap = False
            day = dt_util.as_local(at).date().isoformat()
            summary = days.setdefault(day, [value, value, 0.0, 0])
            summary[0] = min(summary[0], value)
            summary[1] = max(summary[1], value)
            summary[2] += value
            summary[3] += 1
            total += value
            count += 1
        cursor = stop
    points = []
    for first, low, high, last, broken in buckets.values():
        for at, value, gap in sorted(set((first, low, high, last))):
            points.append([at, value, broken or gap])
    values = [p[1] for p in points]
    return dict(
        daily=[
            dict(date=day, minimum=lo, maximum=hi, average=acc / n, count=n)
            for day, (lo, hi, acc, n) in sorted(days.items())
        ],
        points=points,
        count=count,
        minimum=min(values, default=None),
        maximum=max(values, default=None),
        average=total / count if count else None,
    )


def _events(activity, entity_id, metric, start, end):
    kinds = {
        metric + "_" + suffix for suffix in ("device", "restore", "phone", "script")
    }
    events = []
    for row in (*activity.rows, *activity.pending):
        if (
            row["category"] != "climate"
            or row["source"] != entity_id
            or row["kind"] not in kinds
            or row["result"]
            not in {
                "climate_sent",
                "climate_failed",
                "accepted",
                "failed",
                "outcome_unknown",
            }
        ):
            continue
        at = dt_util.parse_datetime(row["observed_at"])
        if at and start <= at < end:
            events.append(
                dict(
                    at=int(at.timestamp() * 1000),
                    kind=row["kind"],
                    result=row["result"],
                )
            )
    events.sort(key=lambda event: event["at"])
    return dict(
        events=events[-MAX_EVENTS:],
        limited=len(events) > MAX_EVENTS or activity.incomplete,
    )


def _identity(climate, key):
    if key not in climate.candidates or not (entity := climate._entity(key)):
        return None
    metric = metric_for(
        entity, climate.hass.states.get(entity.entity_id)
    ) or metric_for(entity)
    return (entity.entity_id, metric) if metric else None


async def history_for(climate, key, hours):
    """Never accept an arbitrary HA entity ID or client-supplied time range."""
    identity = _identity(climate, key)
    if hours not in PERIODS or not identity:
        raise ValueError
    entity_id, metric = identity
    hass = climate.hass
    end = dt_util.utcnow()
    start = end - timedelta(hours=hours)
    result = dict(
        start=int(start.timestamp() * 1000),
        end=int(end.timestamp() * 1000),
        metric=metric,
        **_events(climate.panel.activity, entity_id, metric, start, end),
    )
    if "recorder" not in hass.config.components:
        return dict(**result, status="disabled")
    from homeassistant.components.recorder import get_instance

    try:
        async with asyncio.timeout(25):
            series = await get_instance(hass).async_add_executor_job(
                _series, hass, entity_id, metric, start, end
            )
    except Exception:
        return dict(**result, status="error")
    if _identity(climate, key) != identity:
        raise ValueError
    return dict(**result, status="ok", **series)
