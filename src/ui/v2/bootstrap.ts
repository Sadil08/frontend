/**
 * Inline script placed in <head> so data-ui / data-theme are set before the first paint (no flash in Night).
 * Plain ES5 on purpose: it runs before any bundle. It mirrors settings.ts (readSettings + applyToDocument);
 * bootstrap.test.ts executes it against the same inputs as the TypeScript version and compares the DOM.
 * It never throws: storage can be blocked (private mode), matchMedia can be missing.
 */
function build(force: boolean): string {
  return `(function(){try{
var d=document.documentElement,ls=null;
try{ls=window.localStorage}catch(e){}
function get(k){try{return ls?ls.getItem(k):null}catch(e){return null}}
function set(k,v){try{if(ls){if(v===null)ls.removeItem(k);else ls.setItem(k,v)}}catch(e){}}
var q=null;try{q=new URLSearchParams(window.location.search).get('ui')}catch(e){}
if(q==='v2')set('edify.ui',null);else if(q==='off'||q==='v1')set('edify.ui','off');
var on=${force ? 'true' : "q==='v2'?true:(q==='off'||q==='v1')?false:get('edify.ui')!=='off'"};
if(!on){d.removeAttribute('data-ui');d.removeAttribute('data-motion');return}
var p=get('edify.theme');if(p!=='night'&&p!=='auto')p='day';
var dark=false;try{dark=!!(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)}catch(e){}
var t=p==='auto'?(dark?'night':'day'):p;
d.setAttribute('data-ui','v2');d.setAttribute('data-theme',t);d.setAttribute('data-theme-pref',p);
if(get('edify.motion')==='reduce')d.setAttribute('data-motion','reduce');else d.removeAttribute('data-motion');
d.style.colorScheme=t==='night'?'dark':'light';
}catch(e){}})();`;
}

export const BOOTSTRAP_SCRIPT = build(false);

/**
 * Same script with the flag forced on, for routes that are v2-first (landing, login, register, about, legal): they
 * render the new look whether or not `ui=v2` was ever set. It does not persist anything about the flag.
 */
export const BOOTSTRAP_FORCED_SCRIPT = build(true);
