window.CHURCH_CONFIG = Object.freeze({
  name: 'Imperishable Crown Bible Baptist Church',
  country: 'Kenya',
  currency: 'KES',
  timezone: 'Africa/Nairobi',
  coordinates: Object.freeze({ latitude: '1.233251', longitude: '34.936605' }),
  weatherUrl: 'https://api.open-meteo.com/v1/forecast?latitude=1.233251&longitude=34.936605&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Africa%2FNairobi'
});

(() => {
  const key='imperishable-theme';
  let saved=null; try { saved=localStorage.getItem(key); } catch {}
  const initial=saved==='dark'||saved==='light'?saved:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  document.documentElement.dataset.theme=initial;
})();
document.addEventListener('DOMContentLoaded', () => {
  const church=window.CHURCH_CONFIG;
  const themeButton=document.createElement('button');
  themeButton.type='button'; themeButton.className='theme-toggle'; themeButton.setAttribute('aria-label','Switch to dark mode');
  const paintTheme=()=>{const dark=document.documentElement.dataset.theme==='dark';themeButton.textContent=dark?'☀ Light':'◐ Theme';themeButton.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');};
  const header=document.querySelector('.header-inner');
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#mainNav');
  if(header){
    const actions=document.createElement('div');
    actions.className='header-actions';
    if(toggle) actions.append(toggle);
    actions.append(themeButton);
    header.append(actions);
    paintTheme();
  }
  themeButton.addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=next;try{localStorage.setItem('imperishable-theme',next);}catch{}paintTheme();});
  document.querySelectorAll('.main-nav a[href^="https://imperishable-church-backend.onrender.com/admin/login"]').forEach(a=>{const u=new URL(a.href);u.searchParams.set('theme',document.documentElement.dataset.theme);a.href=u.toString();});

  const setMenuState = open => {
    if (!toggle || !nav) return;
    nav.classList.toggle('is-open',open);
    nav.setAttribute('aria-hidden',String(!open && window.innerWidth<=760));
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Close navigation menu':'Open navigation menu');
    toggle.textContent=open?'×':'☰';
    document.body.classList.toggle('menu-open',open);
  };
  const closeMenu = () => setMenuState(false);
  if (toggle && nav) {
    nav.setAttribute('aria-hidden',window.innerWidth<=760?'true':'false');
    toggle.addEventListener('click', () => { const open=!nav.classList.contains('is-open'); setMenuState(open); if(open) nav.querySelector('a')?.focus(); });
    nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
    document.addEventListener('click',e=>{if(nav.classList.contains('is-open')&&!nav.contains(e.target)&&!toggle.contains(e.target))closeMenu();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('is-open')){closeMenu();toggle.focus();}});
    window.addEventListener('resize',()=>{if(window.innerWidth>760){closeMenu();nav.setAttribute('aria-hidden','false');}else if(!nav.classList.contains('is-open'))nav.setAttribute('aria-hidden','true');});
  }
  document.querySelectorAll('[data-year]').forEach(el=>el.textContent=new Intl.DateTimeFormat('en-KE',{timeZone:church.timezone,year:'numeric'}).format(new Date()));

  const motionQuery=window.matchMedia('(prefers-reduced-motion: reduce)');
  const revealSelectors=[
    '.splash-content',
    '.hero-content, .hero-visual',
    'main > section:not(.hero):not(.bible-intro)',
    '.page-hero .container, .page-intro, .section-head, .quote, .cta-inner',
    '.split > *, .split-banner-copy, .split-banner > img',
    '.cards > .card, .people > .person, .beliefs > .belief, .giving-grid > *, .footer-grid > div',
    '.gallery > img, .photo-frame img, .schedule, .contact-panel, .contact-form, .bible-reader, .scripture-explorer'
  ];
  const setupScrollReveals=()=>{
    if(motionQuery.matches||!('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('motion-ready');
    const targets=[];
    revealSelectors.forEach(selector=>document.querySelectorAll(selector).forEach((element)=>{
      if(element.closest('footer')&&!element.matches('.footer-grid > div')) return;
      if(element.classList.contains('reveal')) return;
      element.classList.add('reveal');
      targets.push(element);
    }));
    const groups=new Map();
    targets.forEach((element)=>{
      const group=element.parentElement;
      const count=groups.get(group)||0;
      element.style.setProperty('--reveal-delay', `${Math.min(count, 5) * 70}ms`);
      groups.set(group, count + 1);
    });
    const observer=new IntersectionObserver((entries)=>entries.forEach((entry)=>{
      if(!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }),{threshold:.12,rootMargin:'0px 0px -24px 0px'});
    targets.forEach((element)=>observer.observe(element));
  };
  setupScrollReveals();
  const onMotionChange=()=>{if(motionQuery.matches){document.documentElement.classList.remove('motion-ready');document.querySelectorAll('.reveal').forEach((element)=>element.classList.add('is-visible'));}else setupScrollReveals();};
  if(typeof motionQuery.addEventListener==='function') motionQuery.addEventListener('change',onMotionChange);
  else if(typeof motionQuery.addListener==='function') motionQuery.addListener(onMotionChange);

  const churchClock=document.querySelector('[data-church-clock]');
  const churchClockValue=churchClock?.querySelector('[data-clock-value]');
  const churchClockPeriod=churchClock?.querySelector('[data-clock-period]');
  const churchClockFormatter=new Intl.DateTimeFormat('en-KE',{timeZone:church.timezone,hour:'numeric',minute:'2-digit',second:'2-digit',hour12:true});
  const churchDate=document.querySelector('[data-church-date]');
  const updateChurchClock=()=>{
    const now=new Date();
    if(churchClock){
      const parts=Object.fromEntries(churchClockFormatter.formatToParts(now).map(part=>[part.type,part.value]));
      if(churchClockValue&&churchClockPeriod){churchClockValue.textContent=`${parts.hour}:${parts.minute}:${parts.second}`;churchClockPeriod.textContent=(parts.dayPeriod||'').toLowerCase();}
      else churchClock.textContent=churchClockFormatter.format(now);
      churchClock.dateTime=now.toISOString();
    }
    if(churchDate)churchDate.textContent=new Intl.DateTimeFormat('en-KE',{timeZone:church.timezone,weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now);
  };
  if(churchClock||churchDate){updateChurchClock();const scheduleClock=()=>{const delay=60000-(Date.now()%60000)+50;window.setTimeout(()=>{updateChurchClock();scheduleClock();},delay);};scheduleClock();}

  const weather=document.querySelector('[data-church-weather]');
  if(weather){
    const summary=weather.querySelector('[data-weather-summary]'); const details=weather.querySelector('[data-weather-details]'); const temperature=weather.querySelector('[data-weather-temp]'); const visual=weather.querySelector('.church-weather-visual'); const forecast=weather.querySelector('[data-weather-forecast]');
    const labels={0:'Clear sky',1:'Mainly clear',2:'Partly cloudy',3:'Overcast',45:'Foggy',48:'Rime fog',51:'Light drizzle',53:'Drizzle',55:'Heavy drizzle',56:'Freezing drizzle',57:'Heavy freezing drizzle',61:'Light rain',63:'Rain',65:'Heavy rain',66:'Freezing rain',67:'Heavy freezing rain',71:'Light snow',73:'Snow',75:'Heavy snow',77:'Snow grains',80:'Light showers',81:'Rain showers',82:'Heavy showers',85:'Snow showers',86:'Heavy snow showers',95:'Thunderstorm',96:'Thunderstorm with hail',99:'Thunderstorm with heavy hail'};
    const icons={0:'☀️',1:'🌤️',2:'⛅',3:'☁️',45:'🌫️',48:'🌫️',51:'🌦️',53:'🌦️',55:'🌧️',56:'🌧️',57:'🌧️',61:'🌦️',63:'🌧️',65:'🌧️',66:'🌧️',67:'🌧️',71:'🌨️',73:'🌨️',75:'❄️',77:'🌨️',80:'🌦️',81:'🌧️',82:'🌧️',85:'🌨️',86:'❄️',95:'⛈️',96:'⛈️',99:'⛈️'};
    const renderForecast=(daily)=>{if(!forecast||!daily?.time)return;forecast.replaceChildren();daily.time.slice(0,4).forEach((date,index)=>{const item=document.createElement('div');item.className='forecast-item';item.setAttribute('role','listitem');const day=document.createElement('span');day.textContent=index===0?'Today':new Intl.DateTimeFormat('en-KE',{timeZone:church.timezone,weekday:'short'}).format(new Date(`${date}T12:00:00`));const icon=document.createElement('b');icon.className='forecast-icon';icon.textContent=icons[daily.weather_code[index]]||'☁️';icon.setAttribute('aria-hidden','true');const condition=document.createElement('strong');condition.textContent=labels[daily.weather_code[index]]||'Forecast';const high=document.createElement('small');high.textContent=`${Math.round(daily.temperature_2m_max[index])}° / ${Math.round(daily.temperature_2m_min[index])}°`;item.append(day,icon,condition,high);forecast.append(item);});};
    const loadWeather=async()=>{const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),8000);try{const response=await fetch(church.weatherUrl,{cache:'no-store',signal:controller.signal});if(!response.ok)throw new Error('Weather request failed');const data=await response.json();const current=data.current;if(!current)throw new Error('Weather data unavailable');const label=labels[current.weather_code]||'Current conditions';if(visual)visual.innerHTML=`<span aria-hidden="true">${icons[current.weather_code]||'☁️'}</span>`;if(summary)summary.textContent=label;if(temperature)temperature.textContent=`${Math.round(current.temperature_2m)}°`;if(details)details.textContent=`Feels like ${Math.round(current.apparent_temperature)}°C · ${Math.round(current.relative_humidity_2m)}% humidity · Wind ${Math.round(current.wind_speed_10m)} km/h`;renderForecast(data.daily);}catch(error){console.warn('Church weather unavailable:',error);if(summary)summary.textContent='Weather temporarily unavailable';if(temperature)temperature.textContent='--°';if(details)details.textContent=`Church location · ${church.timezone}`;if(forecast)forecast.innerHTML='<div class="forecast-unavailable">Forecast temporarily unavailable</div>';}finally{window.clearTimeout(timeout);}};
    loadWeather(); window.setInterval(loadWeather,10*60*1000);
  }
  const form=document.querySelector('#contactForm');
  if(form) form.addEventListener('submit',async e=>{e.preventDefault();if(!form.reportValidity())return;const name=form.querySelector('#name').value.trim();const email=form.querySelector('#email').value.trim();const subject=form.querySelector('#subject').value.trim()||'Website enquiry';const message=form.querySelector('#message').value.trim();const submit=form.querySelector('[type="submit"]');if(submit)submit.disabled=true;const controller=new AbortController();const timeout=window.setTimeout(()=>controller.abort(),10000);try{const response=await fetch('https://imperishable-church-backend.onrender.com/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,subject,message}),signal:controller.signal});const result=await response.json();if(!response.ok)throw new Error(result.error||'Could not send your message.');form.reset();const toast=document.querySelector('#siteToast');if(toast){toast.textContent=result.message||'Your message was sent.';toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),4500);}}catch(error){const toast=document.querySelector('#siteToast');if(toast){toast.textContent=error.name==='AbortError'?'The church server is taking too long. Please try again.':(error.message||'Could not send your message.');toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),5000);}}finally{window.clearTimeout(timeout);if(submit)submit.disabled=false;}});
  if('serviceWorker' in navigator&&/^https?:$/.test(window.location.protocol))window.addEventListener('load',()=>{navigator.serviceWorker.register('./service-worker.js').catch(error=>console.error('Church website offline support could not start:',error));});
});
