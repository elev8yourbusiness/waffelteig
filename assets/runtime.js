/* Kleine Laufzeit für die Design-Vorschau: rendert das Template mit den Werten der Komponente. */
(function () {
  class DCLogic {
    constructor(props) { this.props = props || {}; this.state = {}; }
    setState(patch) { Object.assign(this.state, patch); window.__render(); }
  }
  window.DCLogic = DCLogic;

  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  function lookup(expr, scope) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    const parts = expr.split('.');
    let v = scope[parts[0]];
    for (let i = 1; i < parts.length && v != null; i++) v = v[parts[i]];
    return v;
  }
  function fill(str, scope) {
    const whole = str.match(/^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/);
    if (whole) { const v = lookup(whole[1], scope); return v == null ? '' : String(v); }
    return str.replace(HOLE, (_, e) => { const v = lookup(e, scope); return v == null ? '' : String(v); });
  }
  function processNode(node, scope) {
    if (node.nodeType === 3) {
      if (node.nodeValue.indexOf('{{') > -1) node.nodeValue = fill(node.nodeValue, scope);
      return [node];
    }
    if (node.nodeType !== 1) return [node];
    const tag = node.tagName.toLowerCase();
    if (tag === 'sc-for') {
      const list = lookup((node.getAttribute('list') || '').replace(/[{}]/g, ''), scope) || [];
      const as = node.getAttribute('as') || 'item';
      const out = [];
      list.forEach((item) => {
        Array.from(node.childNodes).forEach((c) => {
          const clone = c.cloneNode(true);
          out.push(...processNode(clone, Object.assign(Object.create(scope), { [as]: item })));
        });
      });
      return out;
    }
    if (tag === 'sc-if') {
      const v = lookup((node.getAttribute('value') || '').replace(/[{}]/g, ''), scope);
      if (!v) return [];
      const out = [];
      Array.from(node.childNodes).forEach((c) => out.push(...processNode(c.cloneNode(true), scope)));
      return out;
    }
    Array.from(node.attributes).forEach((a) => {
      if (a.name.indexOf('hint-') === 0) { node.removeAttribute(a.name); return; }
      if (a.value.indexOf('{{') < 0) return;
      if (a.name.indexOf('on') === 0) {
        const fn = lookup(a.value.replace(/[{}]/g, ''), scope);
        node.removeAttribute(a.name);
        if (typeof fn === 'function') node.addEventListener(a.name.slice(2), (ev) => { ev.preventDefault(); fn(ev); });
      } else {
        node.setAttribute(a.name, fill(a.value, scope));
      }
    });
    const kids = Array.from(node.childNodes);
    kids.forEach((c) => {
      const res = processNode(c, scope);
      if (res.length === 1 && res[0] === c) return;
      res.forEach((r) => node.insertBefore(r, c));
      node.removeChild(c);
    });
    return [node];
  }
  window.__mount = function (Component) {
    const comp = new Component({});
    const tpl = document.getElementById('tpl');
    const root = document.getElementById('root');
    window.__render = function () {
      const frag = tpl.content.cloneNode(true);
      const scope = comp.renderVals();
      const wrap = document.createElement('div');
      wrap.appendChild(frag);
      Array.from(wrap.childNodes).forEach((c) => {
        const res = processNode(c, scope);
        if (!(res.length === 1 && res[0] === c)) { res.forEach((r) => wrap.insertBefore(r, c)); wrap.removeChild(c); }
      });
      root.replaceChildren(...wrap.childNodes);
    };
    window.__render();
  };
})();
