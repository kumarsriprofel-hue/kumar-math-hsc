/* Kumar Math: language. English by default, Bangla on request.
   tl(english, bangla) returns the text for the current language. Switching language reloads the app. */
(function(){
  'use strict';
  let lang = 'en';
  try{ lang = localStorage.getItem('km-lang') === 'bn' ? 'bn' : 'en'; }catch(e){}
  window.KM_LANG = lang;
  window.tl = (en, bn) => (lang === 'bn' ? bn : en);
  window.setLang = l => { try{ localStorage.setItem('km-lang', l === 'bn' ? 'bn' : 'en'); }catch(e){} location.reload(); };
  document.documentElement.lang = lang;
})();
