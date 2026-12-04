  (function(){
    if (sessionStorage.getItem('mo_token')) {
      var s = document.createElement('style');
      s.id = 'sess-hide-style';
      s.textContent = '#login-gate{display:none !important}';
      document.head.appendChild(s);
    }
  })();
