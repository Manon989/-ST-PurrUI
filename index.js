import { getRequestHeaders } from '../../../../script.js';
import * as powerUserModule from '../../../power-user.js';
const { power_user } = powerUserModule;
let active=null;
let deletingThemes=false;
function mount(kind=''){
 if(active)active.close(false);
 const overlay=document.createElement('dialog');overlay.className='pui-overlay '+kind;overlay.setAttribute('aria-label',kind?'确认操作':'选择选项');
 const color=getComputedStyle(document.body).getPropertyValue('--SmartThemeBodyColor').trim();
 const probe=document.createElement('span');probe.style.color=color||getComputedStyle(document.body).color;document.body.append(probe);
 const rgb=getComputedStyle(probe).color.match(/[\d.]+/g)?.map(Number)||[0,0,0];probe.remove();
 const dark=(rgb[0]*.299+rgb[1]*.587+rgb[2]*.114)>145;
 overlay.style.color=dark?'#f5f5f7':'#222';
 overlay.style.setProperty('--pui-surface',dark?'#242426':'#f2f2f7');
 overlay.style.setProperty('--pui-row',dark?'#343436':'#fff');
 document.body.append(overlay);
 try{overlay.showModal();}catch(e){overlay.setAttribute('open','');}
 return overlay;
}
function button(label,cls,fn){const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=label;b.addEventListener('click',fn);return b;}
function session(overlay,done,previous){
 let closed=false;const openedAt=performance.now();
 function close(value){if(closed)return;closed=true;document.removeEventListener('keydown',key,true);if(overlay.open)overlay.close();overlay.remove();if(active?.close===close)active=null;previous?.focus?.({preventScroll:true});done?.(value);}
 function key(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close(false);}}
 document.addEventListener('keydown',key,true);overlay.addEventListener('cancel',e=>{e.preventDefault();close(false);});overlay.addEventListener('click',e=>{if(e.target===overlay&&performance.now()-openedAt>350)close(false);});active={close};return close;
}
function picker(select,restore=null){
 const overlay=mount();const close=session(overlay,null,null);
 const panel=document.createElement('section');panel.className='pui-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','选择选项');
 const handle=document.createElement('div');handle.className='pui-handle';
 const head=document.createElement('div');head.className='pui-heading';const title=document.createElement('span');title.textContent='选择选项';head.append(title,button('取消','pui-action',()=>close(false)));
 const search=document.createElement('input');search.type='search';search.className='pui-search';search.placeholder='搜索';search.setAttribute('aria-label','搜索选项');
 const list=document.createElement('div');list.className='pui-list';
 const options=Array.from(select.options);let rows=[];
 const isTheme=select.id==='themes';
 let selecting=isTheme&&!!restore&&(restore.selecting!==false);
 const picked=new Set(restore?.picked||[]);
 if(restore)search.value=restore.query||'';
 const protectedTheme=option=>option.selected||option.value===select.value||option.value===power_user.theme||!option.value||option.disabled||!!option.parentElement?.disabled;
 const controls=document.createElement('div');controls.className='pui-theme-controls';
 const manage=button('多选','pui-action',()=>{selecting=!selecting;picked.clear();refresh();});
 const all=button('全选','pui-action',()=>{const visible=rows.filter(item=>item.text.includes(search.value.trim().toLowerCase())&&!protectedTheme(item.option));if(visible.length&&visible.every(item=>picked.has(item.option.value)))visible.forEach(item=>picked.delete(item.option.value));else visible.forEach(item=>picked.add(item.option.value));refresh();});
 const remove=button('删除','pui-action pui-danger',async()=>{
 if(deletingThemes||!picked.size)return;
 const names=Array.from(new Set(rows.filter(item=>picked.has(item.option.value)&&!protectedTheme(item.option)).map(item=>item.option.value)));
 if(!names.length)return;
 const previous={picked:names,query:search.value};
 close(false);deletingThemes=true;
 try{
 const ok=await confirmDialog('永久删除 '+names.length+' 个美化主题？此操作无法撤销。',{title:'删除美化主题',confirmText:'删除',danger:true});
 if(!ok){picker(select,previous);return;}
 let success=0;const failed=[];
 for(const name of names){
 if(name===power_user.theme||name===select.value||!select.isConnected){failed.push(name);continue;}
 try{
 const res=await fetch('/api/themes/delete',{method:'POST',headers:getRequestHeaders(),body:JSON.stringify({name})});
 if(!res.ok)throw Error(res.status);
 if(typeof powerUserModule.purrForgetDeletedTheme==='function'){try{powerUserModule.purrForgetDeletedTheme(name);}catch(err){console.warn('[Purr UI] theme cache sync failed',err);}}
 for(const option of Array.from(select.options)){if(option.value===name&&!option.selected)option.remove();}
 success++;
 }catch(err){console.error('[Purr UI] theme delete failed',err);failed.push(name);}
 }
 const summary='主题删除成功 '+success+' 个，失败 '+failed.length+' 个';
 if(failed.length)toastr.warning(summary);else toastr.success(summary);
 if(select.isConnected&&!active)picker(select,{picked:failed,query:previous.query,selecting:failed.length>0});
 }finally{deletingThemes=false;}
 });
 controls.append(manage,all,remove);
 function refresh(){
 title.textContent=isTheme?(selecting?'已选择 '+picked.size+' 个':'选择美化主题'):'选择选项';
 manage.textContent=selecting?'退出多选':'多选';
 all.hidden=!selecting;remove.hidden=!selecting;remove.disabled=!picked.size;
 for(const item of rows){const locked=protectedTheme(item.option);item.row.disabled=selecting?locked:item.option.disabled||!!item.option.parentElement?.disabled;item.check.textContent=selecting?(locked?'保护':picked.has(item.option.value)?'✓':'○'):(item.option.selected?'✓':'');item.row.classList.toggle('pui-picked',selecting&&picked.has(item.option.value));}
 render();
 }
 for(const option of options){
 if(option.hidden||(option.parentElement?.tagName==='OPTGROUP'&&option.parentElement.hidden))continue;
 const row=button('','pui-option',()=>{if(selecting){if(!protectedTheme(option)){picked.has(option.value)?picked.delete(option.value):picked.add(option.value);refresh();}return;}if(!select.isConnected||option.closest('select')!==select||select.disabled||option.disabled||option.parentElement?.disabled){close(false);return;}const changed=select.selectedIndex!==option.index;select.selectedIndex=option.index;close(true);if(changed){select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));}});
 const label=document.createElement('span');label.textContent=option.label||option.text;
 const check=document.createElement('span');check.className='pui-check';check.textContent=option.selected?'✓':'';
 row.append(label,check);row.disabled=option.disabled||!!option.parentElement?.disabled;
 rows.push({row,option,check,text:(option.label||option.text).toLowerCase(),group:option.parentElement?.tagName==='OPTGROUP'?option.parentElement:null});
 }
 function render(){list.replaceChildren();let last=null;const q=search.value.trim().toLowerCase();for(const item of rows){if(!item.text.includes(q))continue;if(item.group&&item.group!==last){const g=document.createElement('div');g.className='pui-group';g.textContent=item.group.label;list.append(g);}last=item.group;list.append(item.row);}if(!list.childElementCount){const empty=document.createElement('div');empty.className='pui-group';empty.textContent='没有匹配选项';list.append(empty);}}
 search.addEventListener('input',render);panel.append(handle,head);if(rows.length>8||isTheme)panel.append(search);if(isTheme)panel.append(controls);panel.append(list);overlay.append(panel);refresh();requestAnimationFrame(()=>list.querySelector('.pui-check:not(:empty)')?.parentElement?.scrollIntoView({block:'nearest'}));
}
function eligible(s){return s instanceof HTMLSelectElement&&!s.disabled&&!s.multiple&&s.size<=1&&!s.classList.contains('select2-hidden-accessible')&&!s.closest('.select2-container,.pui-overlay')&&!s.hasAttribute('data-purr-ui-native');}
let pending=null;
function openPicker(s){if(active||deletingThemes||!eligible(s)||!s.isConnected)return;try{picker(s);}catch(err){console.error('[Purr UI] picker failed',err);active?.close(false);s.setAttribute('data-purr-ui-native','');try{s.showPicker();}catch{}}}
document.addEventListener('pointerdown',e=>{const s=e.target.closest?.('select');if(!eligible(s)||e.button!==0)return;pending={s,id:e.pointerId,x:e.clientX,y:e.clientY};e.preventDefault();}, {capture:true,passive:false});
document.addEventListener('mousedown',e=>{if(eligible(e.target.closest?.('select')))e.preventDefault();},{capture:true,passive:false});
document.addEventListener('pointercancel',()=>{pending=null;},true);
document.addEventListener('pointerup',e=>{const p=pending;pending=null;if(!p||p.id!==e.pointerId||Math.hypot(e.clientX-p.x,e.clientY-p.y)>15)return;e.preventDefault();setTimeout(()=>openPicker(p.s),0);},{capture:true,passive:false});
document.addEventListener('click',e=>{const s=e.target.closest?.('select');if(!eligible(s))return;e.preventDefault();e.stopImmediatePropagation();openPicker(s);},true);
document.addEventListener('keydown',e=>{if(!eligible(e.target)||!['Enter',' ','ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();openPicker(e.target);},true);
function confirmDialog(message,{title='确认操作',confirmText='确定',cancelText='取消',danger=false}={}){
 return new Promise(resolve=>{const overlay=mount('pui-confirm');const close=session(overlay,resolve,document.activeElement);const alert=document.createElement('section');alert.className='pui-alert';alert.setAttribute('role','alertdialog');alert.setAttribute('aria-modal','true');alert.setAttribute('aria-label',title);const body=document.createElement('div');body.className='pui-message';const heading=document.createElement('strong');heading.textContent=title;const text=document.createElement('div');text.textContent=String(message);body.append(heading,text);const actions=document.createElement('div');actions.className='pui-actions';actions.append(button(cancelText,'',()=>close(false)),button(confirmText,danger?'pui-danger':'',()=>close(true)));alert.append(body,actions);overlay.append(alert);});
}
window.PurrUI={confirm:confirmDialog,version:'0.1.4'};
console.info('[Purr UI] 0.1.4 loaded');
