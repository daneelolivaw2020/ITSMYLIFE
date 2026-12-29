'use strict';

// One local HTML loader. Templates are inert; dynamic data is never parsed as HTML.
window.viewTemplates = (() => {
  const elements = new Map(), groups = new Map(), layouts = new Map();
  const editedParents = new WeakMap(), placed = new WeakMap();
  const managed = node => node.nodeType === 1 && (node.hasAttribute('data-view') || node.hasAttribute('data-place'));
  const hasManaged = node => node.nodeType === 1 && (managed(node) || node.querySelector('[data-view],[data-place]'));
  let loading;

  function load() {
    return loading ??= Promise.all([...document.querySelectorAll('meta[name="view-template"]')].map(async meta => {
      const file = meta.content;
      const response = await fetch(file);
      if (!response.ok) throw Error('No se pudo cargar ' + file);
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      for (const template of doc.querySelectorAll('template[data-view-template]')) {
        const content = template.content;
        for (const prototype of content.querySelectorAll('[data-view]')) {
          const id = prototype.dataset.view;
          if (elements.has(id)) throw Error('data-view duplicado: ' + id);
          elements.set(id, prototype);
        }
        for (const prototype of content.querySelectorAll('[data-place]')) {
          const [id, index] = prototype.dataset.place.split(':');
          if (!groups.has(id)) groups.set(id, []);
          groups.get(id).push({ prototype, index: Number(index) });
        }
        // data-order records the original sequence. Only when the designer has
        // reordered markup do we change cross-group placement; repeated and
        // conditional data groups keep their original behavior otherwise.
        for (const prototype of content.querySelectorAll('[data-view]')) {
          const children = [...prototype.querySelectorAll('[data-place]')].filter(child => child.parentElement?.closest('[data-view]') === prototype);
          if (children.some((child, i) => i && Number(child.dataset.order) < Number(children[i-1].dataset.order))) {
            editedParents.set(prototype, new Map(children.map((child,i)=>[child,i])));
          }
        }
      }
      for (const template of doc.querySelectorAll('template[id]:not([data-view-template])')) {
        if (layouts.has(template.id)) throw Error('Plantilla duplicada: ' + template.id);
        layouts.set(template.id, template);
      }
    }));
  }

  // A full, hand-authored component: the actual hierarchy is cloned as-is.
  function stripIndentation(root) {
    // Indentation is for VS Code, not a new child before a control or a label.
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const indentation = [];
    while (walker.nextNode()) if (/^[\s]*\n[\s]*$/.test(walker.currentNode.textContent)) indentation.push(walker.currentNode);
    indentation.forEach(text => text.remove());
    return root;
  }
  function clone(id) {
    const template = layouts.get(id);
    if (!template || template.content.children.length !== 1) throw Error('Plantilla inválida: ' + id);
    return stripIndentation(document.importNode(template.content.firstElementChild, true));
  }
  function fragment(id) {
    const template=layouts.get(id);
    if(!template)throw Error('Plantilla inválida: '+id);
    return stripIndentation(document.importNode(template.content,true));
  }
  function hook(root, name) {
    const target = root.querySelector('[data-hook="' + name + '"]');
    if (!target) throw Error('Falta data-hook: ' + name);
    return target;
  }

  // Clone the editable element; child slots receive live nodes at the original
  // render step, so conditionals, asynchronous draws and repeated rows stay intact.
  function node(id, values = {}) {
    const prototype = elements.get(id);
    if (!prototype) throw Error('Falta data-view: ' + id);
    const element = document.importNode(prototype, false);
    element.removeAttribute('data-place');
    element.removeAttribute('data-order');
    const carriesSlots = [...prototype.childNodes].some(hasManaged);
    for (const child of prototype.childNodes) {
      if (hasManaged(child)) continue;
      if (child.nodeType === 3 && carriesSlots) {
        const text = child.textContent.replace(/\n[ \t]*$/, '');
        if (text.trim()) element.append(document.createTextNode(text));
      } else if (child.nodeType !== 8) element.append(document.importNode(child, true));
    }
    if ('className' in values && (values.exactClass || values.className)) {
      const fixed = element.getAttribute('class') || '';
      element.className = (fixed ? fixed + ' ' : '') + values.className;
    }
    if ('text' in values && (values.truthyText ? values.text : values.text !== undefined)) element.textContent = values.text;
    return element;
  }

  // Resolve one group of live children in the order written in HTML, not in JS.
  // An added wrapper may surround items of the same group. Repeated and conditional
  // groups still execute at their original time; no records, listeners or inputs are copied.
  function place(parent, id, method, ...children) {
    const slots = groups.get(id);
    if (!slots || slots.length !== children.length || new Set(slots.map(slot => slot.index)).size !== children.length || slots.some(slot => !Number.isInteger(slot.index) || slot.index < 0 || slot.index >= children.length)) {
      throw Error('Grupo HTML incompleto: ' + id);
    }
    const parentView = parent.dataset?.view;
    const parentPrototype = parentView ? elements.get(parentView) : null;
    const ranks = parentPrototype && editedParents.get(parentPrototype);
    const output = [], wrappers = new Map();
    for (const {prototype, index} of slots) {
      let value = children[index];
      if (ranks && !(value instanceof Node)) value = document.createTextNode(String(value));
      // When a template contains an extra structural wrapper, keep that wrapper.
      // Bound elements are never cloned again (that would lose event listeners).
      const chain = [];
      let ancestor = prototype.parentElement;
      while (ancestor && ancestor !== parentPrototype && !managed(ancestor)) {
        // Browser-generated TBODY is unnecessary: the original DOM appends the
        // same direct nodes programmatically. Explicit wrappers have attributes.
        if (ancestor.tagName !== 'TBODY' || ancestor.attributes.length) chain.unshift(ancestor);
        ancestor = ancestor.parentElement;
      }
      let holder = null;
      for (const wrapper of chain) {
        let copy = wrappers.get(wrapper);
        if (!copy) {
          copy = document.importNode(wrapper, false);wrappers.set(wrapper, copy);
          if (ranks?.has(prototype)) placed.set(copy, {parent,rank:ranks.get(prototype)});
          if (holder) holder.append(copy);else output.push(copy);
        }
        holder = copy;
      }
      if (holder) holder.append(value);else {
        if(ranks?.has(prototype))placed.set(value,{parent,rank:ranks.get(prototype)});
        output.push(value);
      }
    }
    const result = parent[method](...output);
    if (ranks) {
      const live = [...parent.childNodes].filter(child => placed.get(child)?.parent === parent);
      const ordered = [...live].sort((a,b)=>placed.get(a).rank-placed.get(b).rank);
      if (live.some((child,i)=>child!==ordered[i])) {
        const active = parent.contains(document.activeElement) ? document.activeElement : null;
        const markers = live.map(child => {const marker=document.createComment('view-order');child.before(marker);return marker;});
        markers.forEach((marker,i)=>marker.replaceWith(ordered[i]));
        if(active?.isConnected)active.focus({preventScroll:true});
      }
    }
    return result;
  }
  return {load,clone,fragment,hook,node,place};
})();
