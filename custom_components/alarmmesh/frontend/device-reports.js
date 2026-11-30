// This view calls only the local reports endpoint. A clipboard copy is an explicit user action.
export function deviceReportView(panel, dialog, detail, el, button) {
  const t = panel.t;
  detail.alarmAtOpen ??= panel.hasLiveAlarm(panel.data);
  const heading = el("h2", t.deviceReportTitle);
  const body = el("div");
  const status = el("p");
  status.setAttribute("role", "status");
  dialog.append(heading, el("p", detail.name), el("p", t.reportIntro), body, status);

  const active = () => panel.detail === detail && body.isConnected && panel._hass?.user?.is_admin;
  const call = (operation, fields = {}) => panel._hass.callWS({
    type: "alarmmesh/device_report", operation, kind: detail.hazard, source: detail.id, ...fields,
  });
  const label = code => t["report_" + code];
  const observe = el("button", t.observe), note = el("p"), readings = el("ol");
  observe.type = "button"; note.setAttribute("role","status");
  dialog.append(observe,note,readings);
  let endTimer, started, last;
  function finish() {
    clearTimeout(endTimer); started = null;
    observe.textContent = t.observe; note.textContent = t.observeEnded;
  }
  detail.dispose = () => { clearTimeout(endTimer); started = null; };
  detail.observeReading = snapshot => {
    if (started == null || !active()) return;
    const key = {water:"water_leak",co:"carbon_monoxide"}[detail.hazard] || detail.hazard;
    const value = detail.hazard === "smoke" ? snapshot.sources.find(s => s.entity_id === detail.id)?.status :
      snapshot[key]?.sources.find(s => s.key === detail.id)?.state;
    if (!value || value === last) return;
    last = value;
    readings.append(el("li", Math.floor((Date.now()-started)/1000)+" s · "+(t[detail.hazard === "smoke" ? value : detail.hazard+"_"+value] || t.unknown)));
    if (readings.children.length >= 120) finish();
  };
  observe.addEventListener("click", () => {
    if (started != null) { finish(); return; }
    readings.replaceChildren(); last = null; started = Date.now();
    note.textContent = t.observeWaiting; observe.textContent = t.observeStop;
    endTimer = setTimeout(finish,120000); detail.observeReading(panel.data);
  });
  let data;
  let pending;
  let draft;
  function selection(parent, title, values, chosen) {
    const wrap = el("label", title);
    const select = el("select");
    for (const value of values) {
      const option = el("option", value ? label(value) : t.reportChoose);
      option.value = value;
      option.selected = value === chosen;
      select.append(option);
    }
    wrap.append(select);
    parent.append(wrap);
    return select;
  }
  function preview(parent, getShare) {
    const box = el("details", undefined, "report-preview");
    const area = el("textarea");
    area.readOnly = true;
    area.rows = 9;
    area.setAttribute("aria-label", t.deviceReportPreview);
    const copy = button(t.reportCopy, async () => {
      try {
        await navigator.clipboard.writeText(area.value);
        if (active()) status.textContent = t.deviceReportCopied;
      } catch {
        area.focus();
        area.select?.();
        status.textContent = t.reportManual;
      }
    });
    const download = button(t.reportDownload, () => {
      if (!area.value) return;
      const url = URL.createObjectURL(new Blob([area.value], {type:"application/json"}));
      const link = el("a");
      link.href = url; link.download = "alarmmesh-device-report.json"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    box.append(el("summary", t.deviceReportPreview), el("p", t.reportPrivacy), area, copy, download);
    parent.append(box);
    const refresh = () => {
      const share = getShare();
      area.value = share ? JSON.stringify(share, null, 2) : "";
      copy.disabled = download.disabled = !share;
    };
    refresh();
    return refresh;
  }
  async function request(operation, fields = {}) {
    const check = pending;
    body.replaceChildren();
    status.textContent = t.reportLoading;
    try {
      const fresh = await call(operation, fields);
      if (!active()) return;
      if (data && fresh.identity !== data.identity) {
        draft = null;
        pending = null;
        status.textContent = t.report_source;
        return;
      }
      data = fresh;
      let message = "";
      if (check) {
        const found = data.reports.some(row => row.id === check.report_id);
        if (check.operation === "save") {
          message = found ? t.reportSaved : t.reportNotStored;
          if (found) draft = null;
        }
        if (check.operation === "delete" && !found) message = t.reportDeleted;
      }
      pending = null;
      draw();
      status.textContent = message;
    } catch (error) {
      if (!active()) return;
      status.textContent = t[error?.code] || (pending ? t.reportUncertain : t.error);
      body.append(button(t.reportRetry, () => request("read")));
    }
  }
  function write(operation, reportId, fields = {}) {
    pending = {operation, report_id: reportId};
    request(operation, {identity: data.identity, report_id: reportId, ...fields});
  }
  function draw() {
    body.replaceChildren();
    const form = el("div", undefined, "report-form");
    body.append(el("p", [data.profile.model, data.profile.provider].map(value => value === "unknown" || value === "unknown_origin" ? t.unknown : value).join(" · ")), form);
    const feature = selection(form, t.reportFeature, data.features, data.features.includes(draft?.feature) ? draft.feature : data.features[0]);
    const result = selection(form, t.reportResult, ["", "worked", "partial", "failed", "untested"], draft?.result || "");
    const reading = selection(form, t.reportReading, ["not_checked", "as_expected", "different", "no_feedback"], draft?.reading || "not_checked");
    const setting = selection(form, t.reportSetting, ["unspecified", "physical_device", "simulator"], draft?.test_setting || "unspecified");
    const fields = () => ({feature: feature.value, result: result.value, reading: reading.value, test_setting: setting.value});
    const refresh = preview(form, () => result.value ? {...data.profile, ...fields()} : null);
    const save = button(t.reportSave, () => {
      if (!result.value || pending) return;
      const id = draft?.id || Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
      draft = {id, ...fields()};
      write("save", id, {...fields(), context: data.context});
    });
    save.disabled = !result.value;
    form.addEventListener("change", () => {
      draft = fields();
      save.disabled = !result.value;
      refresh();
    });
    form.append(save);
    body.append(el("h3", t.reportHistory));
    if (!data.reports.length) body.append(el("p", t.reportEmpty));
    for (const row of data.reports) {
      const card = el("section", undefined, "notice");
      card.append(el("h4", label(row.share.feature)), el("p", panel.formatTime(row.created)),
        el("p", t.reportResult + " · " + label(row.share.result)),
        el("p", t.reportReading + " · " + label(row.share.reading)),
        el("p", t.reportSetting + " · " + label(row.share.test_setting)));
      preview(card, () => row.share);
      const remove = button(t.reportDelete, () => {
        const cancel = button(t.cancel, () => { cancel.remove(); confirm.replaceWith(remove); });
        const confirm = button(t.reportConfirm, () => write("delete", row.id), "button destructive");
        remove.replaceWith(confirm, cancel);
        cancel.focus();
      });
      card.append(remove);
      body.append(card);
    }
  }
  request("read");
}
