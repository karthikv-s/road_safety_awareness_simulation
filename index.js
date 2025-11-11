(function () {
      // ---------- CONFIG ----------
      const SAMPLE_STATS = {
        totalDeaths: 112000,
        monthlyAccidents: 8400,
        pledgedTotal: parseInt(localStorage.getItem('pledgeCount') || '0', 10),
        causes: { labels: ['Speeding','Drunk Driving','Distractions','Weather','Other'], values: [38, 25, 18, 8, 11] },
        trend: { labels: ['2019','2020','2021','2022','2023','2024'], values: [120000,115000,110000,108000,113500,112000] }
      };

      // ---------- REVEAL ----------
      (function initReveal(){
        const els = document.querySelectorAll('[data-reveal]');
        if (!('IntersectionObserver' in window)) {
          els.forEach(el => el.style.opacity = 1);
          return;
        }
        const io = new IntersectionObserver((entries)=>{
          entries.forEach(e=>{
            if(e.isIntersecting){
              e.target.style.transform = 'translateY(0)';
              e.target.style.opacity = 1;
              e.target.style.transition = 'all .6s cubic-bezier(.2,.9,.2,1)';
              io.unobserve(e.target);
            }
          });
        }, {threshold: 0.12});
        els.forEach(el=>{
          el.style.opacity = 0; el.style.transform='translateY(10px)';
          io.observe(el);
        });
      })();

      // ---------- COUNTERS ----------
      function animateValue(el, start, end, duration=1600){
        if(!el) return;
        const range = end - start;
        let startTime = null;
        function step(ts){
          if(!startTime) startTime = ts;
          const progress = Math.min((ts - startTime)/duration, 1);
          const value = Math.floor(start + (range * progress));
          el.textContent = value.toLocaleString();
          if(progress < 1) requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }

      document.getElementById('stat-total-deaths').textContent = SAMPLE_STATS.totalDeaths.toLocaleString();
      document.getElementById('stat-monthly-accidents').textContent = SAMPLE_STATS.monthlyAccidents.toLocaleString();
      document.getElementById('stat-pledged').textContent = SAMPLE_STATS.pledgedTotal.toLocaleString();

      animateValue(document.getElementById('counter-deaths'), 0, SAMPLE_STATS.totalDeaths, 1800);
      animateValue(document.getElementById('counter-injuries'), 0, Math.round(SAMPLE_STATS.totalDeaths * 1.8), 1800);
      animateValue(document.getElementById('counter-pledge'), 0, SAMPLE_STATS.pledgedTotal || 120, 1500);

      // ---------- CHARTS ----------
      (function initCharts(){
        try {
          const causesCanvas = document.getElementById('causesChart');
          if (causesCanvas && causesCanvas.getContext) {
            new Chart(causesCanvas.getContext('2d'), {
              type: 'bar',
              data: { labels: SAMPLE_STATS.causes.labels, datasets: [{ data: SAMPLE_STATS.causes.values, borderRadius:6, barThickness:28 }]},
              options: { responsive:true, plugins:{legend:{display:false}}, scales:{ y:{beginAtZero:true,ticks:{callback:v=>v+'%'}}, x:{grid:{display:false}} } }
            });
          }
          const trendCanvas = document.getElementById('trendChart');
          if (trendCanvas && trendCanvas.getContext) {
            new Chart(trendCanvas.getContext('2d'), {
              type: 'line',
              data: { labels: SAMPLE_STATS.trend.labels, datasets: [{ data: SAMPLE_STATS.trend.values, tension:0.28, fill:true, backgroundColor:'rgba(255,186,8,0.12)', borderColor:'#ffba08', pointRadius:3 }]},
              options:{ responsive:true, plugins:{legend:{display:false}}, scales:{ y:{beginAtZero:false}}}
            });
          }
        } catch (err) {
          console.warn('Chart init error', err);
        }
      })();

      // ---------- TICKER ----------
      (function initTicker(){
        const ticker = document.getElementById('ticker');
        if(ticker) ticker.innerHTML = ticker.textContent + ' ' + ticker.textContent;
      })();

      // ---------- SLIDER (custom) ----------
      (function slider(){
        const slides = document.getElementById('slides');
        const prev = document.getElementById('prevSlide');
        const next = document.getElementById('nextSlide');
        if(!slides) return;
        let index = 0;
        const gap = 12;
        function slideWidth() {
          const child = slides.children[0];
          return child ? child.offsetWidth + gap : 300;
        }
        const slideCount = slides.children.length;
        function go(i){
          index = (i + slideCount) % slideCount;
          slides.style.transform = 'translateX(' + (-index * slideWidth()) + 'px)';
        }
        window.addEventListener('resize', ()=>go(index));
        if(prev) prev.addEventListener('click', ()=>go(index-1));
        if(next) next.addEventListener('click', ()=>go(index+1));
        // auto advance
        let sliderInterval = setInterval(()=>go(index+1), 6000);
        // pause on hover/focus
        slides.addEventListener('mouseenter', ()=>clearInterval(sliderInterval));
        slides.addEventListener('mouseleave', ()=>sliderInterval = setInterval(()=>go(index+1), 6000));
        slides.addEventListener('focusin', ()=>clearInterval(sliderInterval));
        slides.addEventListener('focusout', ()=>sliderInterval = setInterval(()=>go(index+1), 6000));
        // init
        setTimeout(()=>go(0), 50);
      })();

      // ---------- PLEDGE MODAL & Local Storage ----------
      const modalBackdrop = document.getElementById('modalBackdrop');
      const openPledge = document.getElementById('openPledge');
      const takePledgeBtn = document.getElementById('takePledgeBtn');
      const pledgeLink = document.getElementById('pledge-link');
      const pledgeLink2 = document.getElementById('pledge-link-2');
      const closeModal = document.getElementById('closeModal');
      const cancelPledge = document.getElementById('cancelPledge');
      const pledgeForm = document.getElementById('pledgeForm');

      function showModal(){ if(modalBackdrop){ modalBackdrop.style.display = 'flex'; const nameInput = document.getElementById('name'); if(nameInput) nameInput.focus(); } }
      function hideModal(){ if(modalBackdrop) modalBackdrop.style.display = 'none'; }

      [openPledge, takePledgeBtn, pledgeLink, pledgeLink2].forEach(el=>el && el.addEventListener('click', (e)=>{ e.preventDefault(); showModal(); }));
      [closeModal, cancelPledge].forEach(el=>el && el.addEventListener('click', hideModal));
      if(modalBackdrop) modalBackdrop.addEventListener('click', (e)=>{ if(e.target===modalBackdrop) hideModal(); });

      if(pledgeForm){
        pledgeForm.addEventListener('submit', (e)=>{
          e.preventDefault();
          const name = (pledgeForm.name && pledgeForm.name.value.trim()) || 'Anonymous';
          const email = (pledgeForm.email && pledgeForm.email.value.trim()) || '';
          const message = (pledgeForm.message && pledgeForm.message.value.trim()) || '';
          const pledges = JSON.parse(localStorage.getItem('pledges') || '[]');
          pledges.push({name, email, message, time:new Date().toISOString()});
          localStorage.setItem('pledges', JSON.stringify(pledges));
          // increment pledge counter
          const count = parseInt(localStorage.getItem('pledgeCount') || '0',10) + 1;
          localStorage.setItem('pledgeCount', count);
          const statPledged = document.getElementById('stat-pledged');
          if(statPledged) statPledged.textContent = count.toLocaleString();
          const counterPledgeEl = document.getElementById('counter-pledge');
          if(counterPledgeEl) animateValue(counterPledgeEl, 0, count, 1000);
          alert('Thank you for taking the pledge — small actions save lives!');
          hideModal();
          pledgeForm.reset();
        });
      }

      // view pledges on click (simple)
      const viewPledgesBtn = document.getElementById('viewPledges');
      if(viewPledgesBtn){
        viewPledgesBtn.addEventListener('click', ()=>{
          const pledges = JSON.parse(localStorage.getItem('pledges') || '[]');
          if(!pledges.length) return alert('No pledges yet. Be the first!');
          const names = pledges.map(p => '- ' + p.name + (p.message ? ': ' + p.message : '') + ' (' + new Date(p.time).toLocaleString() + ')').join('\n\n');
          const w = window.open('', 'pledges', 'width=600,height=400,scrollbars=yes');
          if(w){
            w.document.title = 'Pledges';
            w.document.body.style.fontFamily = 'Inter, system-ui, Arial, sans-serif';
            w.document.body.style.padding = '12px';
            const pre = w.document.createElement('pre');
            pre.textContent = 'Pledges:\n\n' + names;
            pre.style.whiteSpace = 'pre-wrap';
            w.document.body.appendChild(pre);
          } else {
            alert('Pledges:\n\n' + names);
          }
        });
      }

      
      document.addEventListener('DOMContentLoaded', ()=>{
        const pcount = parseInt(localStorage.getItem('pledgeCount') || '0',10);
        if(pcount && document.getElementById('stat-pledged')) document.getElementById('stat-pledged').textContent = pcount.toLocaleString();
        if(document.getElementById('year')) document.getElementById('year').textContent = new Date().getFullYear();
      });

      
      const hamburger = document.getElementById('hamburger');
      const mobileNav = document.getElementById('mobileNav');
      if(hamburger){
        hamburger.addEventListener('click', ()=>{ mobileNav.style.display = mobileNav.style.display === 'none' ? 'block' : 'none'; });
      }

      
      const learnBtn = document.getElementById('learnBtn');
      if(learnBtn) learnBtn.addEventListener('click', ()=>{ const t = document.getElementById('tips'); if(t) t.scrollIntoView({behavior:'smooth'}); });

      
      document.addEventListener('keydown', (e)=>{ if(e.key === 'Escape'){ hideModal(); closeDonateModal(); } });

      
      const donateBtn = document.getElementById('donateBtn');
      const donateBackdrop = document.getElementById('donateBackdrop');
      const closeDonate = document.getElementById('closeDonate');
      function showDonateModal(){ if(donateBackdrop) donateBackdrop.style.display = 'flex'; }
      function closeDonateModal(){ if(donateBackdrop) donateBackdrop.style.display = 'none'; }
      if(donateBtn) donateBtn.addEventListener('click', showDonateModal);
      if(closeDonate) closeDonate.addEventListener('click', closeDonateModal);
      if(donateBackdrop) donateBackdrop.addEventListener('click', (e)=>{ if(e.target === donateBackdrop) closeDonateModal(); });

      
      const darkToggle = document.getElementById('darkToggle');
      function applyTheme(isDark){
        if(isDark){
          document.body.classList.add('dark');
          darkToggle.textContent = '☀️';
          darkToggle.setAttribute('aria-pressed','true');
        } else {
          document.body.classList.remove('dark');
          darkToggle.textContent = '🌙';
          darkToggle.setAttribute('aria-pressed','false');
        }
        try { localStorage.setItem('site-dark', isDark ? '1' : '0'); } catch(e){}
      }
      
      let initialDark = false;
      try {
        const stored = localStorage.getItem('site-dark');
        if(stored !== null) initialDark = stored === '1';
        else initialDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      } catch(e){}
      applyTheme(initialDark);
      darkToggle.addEventListener('click', ()=>{
        const isDark = document.body.classList.contains('dark');
        applyTheme(!isDark);
      });

      
      window.addEventListener('load', ()=>{ const evt = new Event('resize'); window.dispatchEvent(evt); });
      window.addEventListener('load', ()=>{ setTimeout(()=>window.dispatchEvent(new Event('resize')),300); });

      
      if (!window.console) window.console = { log: ()=>{}, warn: ()=>{}, error: ()=>{} };

    })();