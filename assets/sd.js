return (async () => {
  const t = await (await fetch("https://dipbu.app/assets/sepet-surucu.js?" + Date.now())).text(); new Function(t)();
  if (u === "") sessionStorage.removeItem("dipbuDrv");
  const prev = JSON.parse(sessionStorage.getItem("dipbuT") || "null");
  const items = u === "" ? [{ u: location.href.split("?")[0], sz: sz, n: document.title.split(/[|–]/)[0].trim() }] : prev;
  if (u === "") sessionStorage.setItem("dipbuT", JSON.stringify(items));
  window.__dipbuLog = []; window.__dipbuEnd = 0; window.__dipbuDrvOn = 0;
  if (u !== "") { try { run = JSON.parse(sessionStorage.getItem("dipbuDrv")).run; } catch (e) {} await new Promise(r => setTimeout(r, 2500)); }
  window.DIPBU_DRV({ run: run, store: "t", hold: 1, dry: 1, items: items, addr: null });
  for (let i = 0; i < 56 && !window.__dipbuEnd; i++) await new Promise(r => setTimeout(r, 500));
  const S = window.__dipbuState;
  return JSON.stringify({ p: location.pathname.slice(0, 40), step: S.step, st: S.it.map(x => x.st + (x.err ? ":" + x.err : "")).join(), next: (window.__dipbuNext || "").replace(location.origin, ""), net: (window.__dipbuNet || []).map(x => x.s + " " + x.u.replace(location.origin, "").slice(0, 34)).slice(-2), log: window.__dipbuLog.filter(x => !/^msg:/.test(x)).slice(-4).map(x => x.slice(0, 70)), dry: (window.__dipbuDry || []).join(" ").slice(0, 420) });
})();
