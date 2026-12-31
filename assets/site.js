(function(){
  var d=document.documentElement;
  // header shadow + progress
  var head=document.querySelector('.site-head'), bar=document.querySelector('.progress span'), post=document.querySelector('.post .prose');
  function onScroll(){
    if(head) head.classList.toggle('scrolled', window.scrollY>8);
    if(bar && post){
      var r=post.getBoundingClientRect(), total=r.height-window.innerHeight*0.6;
      var p=Math.min(1,Math.max(0,(-r.top+window.innerHeight*0.2)/Math.max(1,total)));
      bar.style.width=(p*100)+'%';
    }
  }
  window.addEventListener('scroll',onScroll,{passive:true}); onScroll();

  // mobile drawer
  var mb=document.querySelector('.menu-open'), dr=document.getElementById('drawer');
  if(mb&&dr) mb.addEventListener('click',function(){
    var open=dr.hasAttribute('hidden'); if(open) dr.removeAttribute('hidden'); else dr.setAttribute('hidden','');
    mb.setAttribute('aria-expanded',open); mb.setAttribute('aria-label',open?'Close menu':'Open menu');
  });

  // reading settings
  var prefs={}; try{prefs=JSON.parse(localStorage.getItem('tla-prefs')||'{}')}catch(e){}
  var panel=document.getElementById('a11y'), opener=document.querySelector('.a11y-open');
  function sync(){
    document.querySelectorAll('.seg').forEach(function(seg){
      var k=seg.dataset.pref, v=prefs[k]||'';
      seg.querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed', b.dataset.v===v)});
    });
  }
  function setPref(k,v){
    if(v) {prefs[k]=v; d.dataset[k]=v;} else {delete prefs[k]; delete d.dataset[k];}
    try{localStorage.setItem('tla-prefs',JSON.stringify(prefs))}catch(e){}
    sync();
  }
  document.querySelectorAll('.seg button').forEach(function(b){
    b.addEventListener('click',function(){setPref(b.parentNode.dataset.pref,b.dataset.v)});
  });
  function closeP(){ if(panel&&!panel.hidden){panel.hidden=true; opener&&opener.focus();} }
  if(opener&&panel){
    opener.addEventListener('click',function(){ panel.hidden=!panel.hidden; if(!panel.hidden){sync(); panel.querySelector('.a11y-close').focus();} });
    panel.addEventListener('click',function(e){ if(e.target===panel) closeP(); });
    panel.querySelector('.a11y-close').addEventListener('click',closeP);
    document.addEventListener('keydown',function(e){ if(e.key==='Escape') closeP(); });
  }

  // reveal on scroll
  var els=document.querySelectorAll('.reveal');
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in'); io.unobserve(e.target);}})},{rootMargin:'0px 0px -6% 0px'});
    els.forEach(function(el){io.observe(el)});
  } else els.forEach(function(el){el.classList.add('in')});

  // subscribe (preview only)
  var f=document.querySelector('.sub-form');
  if(f) f.addEventListener('submit',function(e){
    e.preventDefault(); var i=f.querySelector('input'), m=f.querySelector('.sub-msg');
    if(!/^\S+@\S+\.\S+$/.test(i.value)){ m.style.color='var(--plum)'; m.textContent='Please enter a valid email address.'; i.focus(); return; }
    m.style.color=''; m.textContent='Thank you! (Design preview: sign-ups connect when the new site goes live.)'; i.value='';
  });

  // share
  var url=location.href, title=document.title;
  document.querySelectorAll('[data-share]').forEach(function(a){
    a.href = a.dataset.share==='wa' ? 'https://wa.me/?text='+encodeURIComponent(title+' '+url) : 'https://twitter.com/intent/tweet?text='+encodeURIComponent(title)+'&url='+encodeURIComponent(url);
  });
  var cp=document.querySelector('.copy-link');
  if(cp) cp.addEventListener('click',function(){
    (navigator.clipboard?navigator.clipboard.writeText(url):Promise.reject()).then(function(){cp.textContent='Link copied'},function(){prompt('Copy this link',url)});
    setTimeout(function(){cp.textContent='Copy link'},2200);
  });

  // journal
  var list=document.getElementById('j-list');
  if(list && window.TLA_INDEX){
    var data=window.TLA_INDEX, q=document.getElementById('q'), count=document.querySelector('.j-count'), desc=document.getElementById('j-desc');
    var chips=document.querySelectorAll('.chip[data-c]'), cur='';
    function esc(s){return s.replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
    function render(){
      var term=(q.value||'').trim().toLowerCase();
      var rows=data.filter(function(p){return (!cur||p.cs===cur) && (!term || (p.t+' '+p.e+' '+p.c).toLowerCase().indexOf(term)>-1)});
      var html='', year='';
      rows.forEach(function(p){
        var y=p.d.slice(0,4); if(y!==year){year=y; html+='<h2 class="j-year">'+y+'</h2>';}
        html+='<a class="j-row" href="p/'+p.s+'.html"><span class="j-date">'+p.dh+'</span><span><span class="kicker '+p.side+'">'+esc(p.c)+'</span><span class="j-t" style="display:block">'+esc(p.t)+'</span><span class="j-e">'+esc(p.e)+'</span></span>'+
          (p.im?'<span class="j-thumb"><img src="'+p.im+'" alt="" loading="lazy"></span>':'<span class="j-thumb empty '+p.side+'"></span>')+'</a>';
      });
      list.innerHTML = html || '<p class="j-empty">Nothing found. Try another word.</p>';
      count.textContent = rows.length+(rows.length===1?' piece':' pieces')+(cur?' in '+window.TLA_CATS[cur][0]:'')+(term?' matching “'+q.value.trim()+'”':'');
      desc.textContent = cur ? window.TLA_CATS[cur][1] : 'Poems, essays, reviews and stories. Pick a shelf or search.';
      chips.forEach(function(c){c.setAttribute('aria-pressed', c.dataset.c===cur)});
    }
    function fromHash(){
      var h=location.hash.slice(1);
      if(h==='search'){ cur=''; setTimeout(function(){q.focus()},50); }
      else cur = window.TLA_CATS[h] ? h : '';
      render();
    }
    chips.forEach(function(c){c.addEventListener('click',function(){cur=c.dataset.c; history.replaceState(null,'',cur?'#'+cur:location.pathname); render();})});
    q.addEventListener('input',render);
    window.addEventListener('hashchange',fromHash);
    fromHash();
  }
})();
