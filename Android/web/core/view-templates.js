'use strict';

// One local HTML loader. Templates are inert; dynamic data is never parsed as HTML.
window.viewTemplates = (() => {
  const layouts = new Map();
  let loading;

  function load() {
    return loading ??= Promise.all([...document.querySelectorAll('meta[name="view-template"]')].map(async meta => {
      const file = meta.content;
      const response = await fetch(file);
      if (!response.ok) throw Error('No se pudo cargar ' + file);
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      for (const template of doc.querySelectorAll('template[id]')) {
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

  return {load,clone,fragment,hook};
})();
