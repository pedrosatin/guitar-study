/* Composes page chrome once; never rebuilds exercise or media nodes. */
(function () {
  'use strict';
  const root = new URL('../', document.currentScript.src);
  const current = window.STUDY_MODULES.find(module => location.pathname.includes('/' + module.path + '/'));
  window.mountStudyNavigation(root, current);
  if (current) window.mountPracticeLog(current);
})();
