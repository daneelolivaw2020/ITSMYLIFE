'use strict';
window.addEventListener('DOMContentLoaded',async()=>{
  const element=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
  const status=text=>document.querySelector('#lab-status').textContent=text;
  const sample=(name,file)=>{const host=document.querySelector('[data-sample="'+name+'"]'),source=element('code',file);source.className='lab-source';host.append(source);return host;};
  try{
    await viewTemplates.load();
    const click=()=>status('Control de ejemplo activado.');
    const buttons=sample('buttons','components/button/button.html'),row=element('div');row.className='lab-controls';buttons.append(row);
    row.append(components.action('Guardar',click,'Check','primary'),components.action('Editar',click,'SquarePen'),cutUI.button('Agregar',click,'Plus'));
    const fields=sample('fields','components/field/field.html');
    const form=cutUI.group(fields,'Campos de ejemplo');
    cutUI.field(form,'Nombre','text','Actividad');
    cutUI.field(form,'Cantidad','number',3);
    cutUI.field(form,'Completado','checkbox',true);
    cutUI.field(form,'Estado','select','pending',[['pending','Pendiente'],['complete','Completado']]);
    cutUI.field(form,'Notas','textarea','Texto de ejemplo');
    sample('dialog','components/dialog/dialog.html').append(components.action('Abrir diálogo',()=>{
      const modal=cutUI.dialog('Registro de ejemplo');cutUI.field(modal,'Descripción','text','');
      cutUI.submit(modal,'Aceptar',()=>status('Ejemplo aceptado (no guardado).'));
    },'SquarePen'));
    const segments=sample('segments','components/segments/segments.html'),tabs=element('div');segments.append(tabs);
    const renderTab=selected=>tabs.replaceChildren(components.segments('Vista',[['day','Día'],['week','Semana'],['month','Mes']],selected,renderTab));renderTab('day');
    sample('search','components/search/search.html').append(components.search('Buscar',value=>status('Búsqueda: '+value)).wrap);
    sample('heading','components/header/header.html').append(components.sectionTitle('Título de sección','ListChecks'));
    sample('navigation','components/navigation/navigation.html').append(components.navRow('Campañas','Map',click,'Descripción de ejemplo'));
    const disclosure=sample('disclosure','components/disclosure/disclosure.html'),details=element('details');details.className='cut-section';details.open=true;
    components.disclosure(details,{title:'Objetivos',glyph:'Flag',color:'var(--color-home-objectives)',done:2,total:5});details.append(element('p','Contenido desplegable de ejemplo.'));disclosure.append(details);
    sample('table','components/table/table.html').append(components.dataTable('Registros',['Actividad','Puntos'],[['Leer','+3'],['Dibujar','+5']]));
    const gems=sample('gems','components/gem/gem.html');gems.append(gemUI.lanes({normal:[1],gold:[1,2]}),gemUI.lanes());
    cutUI.iconPicker(sample('icon','components/icon-picker/icon-picker.html'),'Gem');
    const loadPalette=async()=>{
      const response=await fetch('../design-system/colors.css',{cache:'no-store'});if(!response.ok)throw Error('No se pudo leer la paleta.');
      const css=await response.text(),list=document.querySelector('#palette-list');list.replaceChildren();
      for(const match of css.matchAll(/^\s*\/\* (.+?) \*\/\s*$|^\s*(--color-[\w-]+):\s*(.+);$/gm)){
        if(match[1]){if(!match[1].startsWith('ITSMYLIFE'))list.append(element('h3',match[1]));continue;}
        const name=match[2],row=element('div'),swatch=element('span'),label=element('div');row.className='lab-color-row';swatch.className='lab-swatch';swatch.style.background='var('+name+')';label.append(element('code',name),element('small',match[3]));row.append(swatch,label);list.append(row);
      }
    };
    await loadPalette();
    new MutationObserver(()=>loadPalette().catch(console.error)).observe(document.head,{childList:true});
    const list=document.querySelector('#template-list');
    for(const meta of document.querySelectorAll('meta[name="view-template"]')){
      const box=element('details'),summary=element('summary',meta.content.replace('../','')),pre=element('pre');box.append(summary,pre);list.append(box);
      box.addEventListener('toggle',async()=>{if(box.open){const r=await fetch(meta.content);pre.textContent=await r.text();}});
    }
  }catch(error){status(error.message);console.error(error);}
});
