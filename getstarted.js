/* ---------- Global UI state ---------- */
let speedData=[],timeData=[],currentSpeed=0,isPresentationMode=false,speedLimit=60;
let selectedVehicle=null;
let isOverSpeeding = false;
let voiceEnabled = true;

/* ---------- DOM Elements ---------- */
const currentSpeedElement=document.getElementById('current-speed');
const statusMessageElement=document.getElementById('status-message');
const latitudeElement=document.getElementById('latitude');
const longitudeElement=document.getElementById('longitude');
const driverScoreElement=document.getElementById('driver-score');
const consistencyScoreElement=document.getElementById('consistency-score');
const limitScoreElement=document.getElementById('limit-score');
const accelerationScoreElement=document.getElementById('acceleration-score');
const brakingScoreElement=document.getElementById('braking-score');
const modeToggle=document.getElementById('mode-toggle');
const speedSlider=document.getElementById('speed-slider');
const sliderValue=document.getElementById('slider-value');
const vehicleWarning=document.getElementById('vehicle-warning');
const presentationWarning=document.getElementById('presentation-warning');

/* ---------- Vehicle Selection ---------- */
document.querySelectorAll('input[name="vehicle"]').forEach(rb=>{
    rb.addEventListener('change',function(){
        selectedVehicle=this.checked?this.value:null;
        vehicleWarning.style.display='none';
        if(window._lastRouteInfo) applyRouteSpeedLimit(window._lastRouteInfo.roadType);
    });
});

/* ---------- Mode Toggle ---------- */
modeToggle.addEventListener('change',()=>{ isPresentationMode=modeToggle.checked; });

/* ---------- Slider Input ---------- */
speedSlider.addEventListener('input',function(){
    if(!selectedVehicle){
        vehicleWarning.style.display='block';
        this.value=currentSpeed;
        sliderValue.textContent=this.value+' km/h';
        return;
    } else { vehicleWarning.style.display='none'; }

    if(!isPresentationMode){
        presentationWarning.style.display='block';
        this.value=currentSpeed;
        sliderValue.textContent=this.value+' km/h';
        return;
    } else { presentationWarning.style.display='none'; }

    const speed=parseInt(this.value);
    sliderValue.textContent=speed+' km/h';
    updateSpeedDisplay(speed);
});

/* ---------- Gauge ---------- */
const gaugeCtx=document.getElementById('speed-gauge').getContext('2d');
const gaugeChart=new Chart(gaugeCtx,{
    type:'doughnut',
    data:{
        labels:['Speed','Remaining'],
        datasets:[{
            data:[0,140],
            backgroundColor:['#3498db','#e0e0e0'],
            borderWidth:0,
            cutout:'80%'
        }]
    },
    options:{
        rotation:-90,
        circumference:180,
        plugins:{legend:{display:false},tooltip:{enabled:false}},
        animation:{duration:400}
    }
});

/* ---------- Voice Alerts ---------- */
function speakAlert(msg){
    if(!voiceEnabled) return;
    window.speechSynthesis.cancel();
    const utter=new SpeechSynthesisUtterance(msg);
    utter.rate=1; utter.pitch=1;
    window.speechSynthesis.speak(utter);
}

/* ---------- Speed Display + History + Score ---------- */
function updateSpeedDisplay(speed){
    currentSpeed=speed;
    currentSpeedElement.textContent=speed;

    // Update status message and voice
    if(speed < speedLimit * 0.7){
        statusMessageElement.textContent='Safe Driving';
        if(isOverSpeeding){
            isOverSpeeding=false;
            speakAlert("You are back within safe speed limit.");
        }
    } else if(speed < speedLimit){
        statusMessageElement.textContent='Caution';
    } else {
        statusMessageElement.textContent='Over Speed!';
        if(!isOverSpeeding){
            isOverSpeeding=true;
            speakAlert("Over speeding detected! Please slow down immediately.");
        }
    }

    // Update gauge
    const val=Math.min(speed,140);
    gaugeChart.data.datasets[0].data=[val,140-val];
    let color=val<speedLimit*0.7?'#4CAF50':val<speedLimit?'#FFC107':'#F44336';
    gaugeChart.data.datasets[0].backgroundColor=[color,'#e0e0e0'];
    gaugeChart.update();

    // Record speed history every change
    const now=new Date().toLocaleTimeString();
    speedData.push(speed);
    timeData.push(now);
    if(speedData.length>50){ speedData.shift(); timeData.shift(); }
    speedChart.update();

    // Update safety score
    updateDriverScore();

    // Check overspeed for route
    checkSpeedAgainstLimit(speed);
}

/* ---------- Driver Safety Score Algorithm ---------- */
function updateDriverScore(){
    if(speedData.length<2){
        driverScoreElement.textContent='100';
        consistencyScoreElement.textContent='100';
        limitScoreElement.textContent='100';
        accelerationScoreElement.textContent='100';
        brakingScoreElement.textContent='100';
        return;
    }

    const diffs=speedData.slice(1).map((v,i)=>Math.abs(v-speedData[i]));
    const avgDiff=diffs.reduce((a,b)=>a+b,0)/diffs.length;

    const consistency=Math.max(0,100-avgDiff*2);
    const overLimitCount=speedData.filter(s=>s>speedLimit).length;
    const limit=Math.max(0,100-(overLimitCount/speedData.length*100));
    const accJumps=diffs.filter(d=>d>12).length;
    const smoothAccel=Math.max(0,100-accJumps*4);
    const brakeJumps=diffs.filter(d=>d>15).length;
    const smoothBrake=Math.max(0,100-brakeJumps*5);

    const total=(consistency+limit+smoothAccel+smoothBrake)/4;

    consistencyScoreElement.textContent=Math.round(consistency);
    limitScoreElement.textContent=Math.round(limit);
    accelerationScoreElement.textContent=Math.round(smoothAccel);
    brakingScoreElement.textContent=Math.round(smoothBrake);
    driverScoreElement.textContent=Math.round(total);
}

/* ---------- Speed History Chart ---------- */
const ctx=document.getElementById('speed-chart').getContext('2d');
const speedChart=new Chart(ctx,{
    type:'line',
    data:{
        labels:timeData,
        datasets:[{
            label:'Speed (km/h)',
            data:speedData,
            borderColor:'#3498db',
            backgroundColor:'rgba(52,152,219,0.2)',
            tension:0.3
        }]
    },
    options:{
        responsive:true,
        animation:{duration:300},
        scales:{y:{beginAtZero:true,max:140}}
    }
});

/* ---------- Reset ---------- */
document.getElementById('reset-btn').addEventListener('click',()=>{
    speedData=[]; timeData=[]; currentSpeed=0;
    currentSpeedElement.textContent='0';
    statusMessageElement.textContent='Safe Driving';
    [driverScoreElement,consistencyScoreElement,limitScoreElement,accelerationScoreElement,brakingScoreElement].forEach(el=>el.textContent='100');
    speedSlider.value=0; sliderValue.textContent='0 km/h';
    gaugeChart.data.datasets[0].data=[0,140]; gaugeChart.update();
    speedChart.update();
    if(window._routeLayer){ window._routeLayer.remove(); window._routeLayer=null; }
    document.getElementById('distance-info').textContent='';
    document.getElementById('route-type-info').textContent='';
    window._lastRouteInfo=null;
});

/* ---------- Geolocation (optional) ---------- */
navigator.geolocation.getCurrentPosition(pos=>{
    latitudeElement.textContent=pos.coords.latitude.toFixed(4);
    longitudeElement.textContent=pos.coords.longitude.toFixed(4);
},()=>{latitudeElement.textContent='0.0000';longitudeElement.textContent='0.0000';});

/* ---------- Offline Route Classification & Map Logic ---------- */
const ROUTE_THRESHOLDS={NATIONAL:100,STATE:30,MAJOR:10};
const SPEED_LIMITS={
    "Car":{national:100,state:80,major:90,city:50},
    "Bike":{national:80,state:70,major:75,city:45},
    "Scooter":{national:70,state:60,major:65,city:40},
    "Heavy Vehicle":{national:80,state:60,major:70,city:40}
};
const ROUTE_COLORS={national:'#2e7d32',state:'#1976d2',major:'#ff9800',city:'#9c27b0'};

(function initMap(){
    const map=L.map('map').setView([20.5937,78.9629],5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap'}).addTo(map);
    let startMarker=null,destMarker=null;

    map.on('click',function(e){
        if(!startMarker){
            startMarker=L.marker(e.latlng,{draggable:true}).addTo(map).bindPopup('Current Location').openPopup();
            startMarker.on('dragend',()=>{if(destMarker) analyzeAndDrawRoute(startMarker.getLatLng(),destMarker.getLatLng(),map);});
            statusMessageElement.textContent='Start set. Click destination.';
        } else if(!destMarker){
            destMarker=L.marker(e.latlng,{draggable:true}).addTo(map).bindPopup('Destination').openPopup();
            destMarker.on('dragend',()=>{if(startMarker) analyzeAndDrawRoute(startMarker.getLatLng(),destMarker.getLatLng(),map);});
            analyzeAndDrawRoute(startMarker.getLatLng(),destMarker.getLatLng(),map);
        } else {
            if(window._routeLayer){window._routeLayer.remove();window._routeLayer=null;}
            map.removeLayer(startMarker);map.removeLayer(destMarker);
            startMarker=L.marker(e.latlng,{draggable:true}).addTo(map).bindPopup('Current Location').openPopup();
            startMarker.on('dragend',()=>{if(destMarker) analyzeAndDrawRoute(startMarker.getLatLng(),destMarker.getLatLng(),map);});
            destMarker=null;
            document.getElementById('distance-info').textContent='';
            document.getElementById('route-type-info').textContent='';
            window._lastRouteInfo=null;
            statusMessageElement.textContent='Start set. Click destination.';
        }
    });
    window._leafletMap=map;
})();

function haversineDistance(lat1,lon1,lat2,lon2){
    const R=6371;
    const dLat=(lat2-lat1)*Math.PI/180;
    const dLon=(lon2-lon1)*Math.PI/180;
    const a=Math.sin(dLat/2)**2+Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
    const c=2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
    return R*c;
}

function analyzeAndDrawRoute(startLatLng,destLatLng,map){
    const lat1=startLatLng.lat,lon1=startLatLng.lng;
    const lat2=destLatLng.lat,lon2=destLatLng.lng;
    const dist=haversineDistance(lat1,lon1,lat2,lon2);
    document.getElementById('distance-info').textContent=`📍 Distance: ${dist.toFixed(2)} km`;

    let roadTypeKey='city';
    if(dist>ROUTE_THRESHOLDS.NATIONAL) roadTypeKey='national';
    else if(dist>ROUTE_THRESHOLDS.STATE) roadTypeKey='state';
    else if(dist>ROUTE_THRESHOLDS.MAJOR) roadTypeKey='major';
    else roadTypeKey='city';

    const labels={national:'National Highway',state:'State Highway',major:'Major Road',city:'City / Local Road'};
    const label=labels[roadTypeKey];
    document.getElementById('route-type-info').textContent=`🛣️ Detected (simulated): ${label}`;

    const points=[[lat1,lon1],[lat2,lon2]];
    if(window._routeLayer){window._routeLayer.remove();window._routeLayer=null;}
    window._routeLayer=L.polyline(points,{color:ROUTE_COLORS[roadTypeKey],weight:6,opacity:0.8}).addTo(window._leafletMap);
    window._leafletMap.fitBounds(window._routeLayer.getBounds(),{padding:[40,40]});
    window._lastRouteInfo={distanceKm:dist,roadTypeKey,roadTypeLabel:label};

    if(!selectedVehicle){
        statusMessageElement.textContent='⚠️ Select your vehicle to get a speed limit for this route.';
        return;
    }
    applyRouteSpeedLimit(roadTypeKey);
}

function applyRouteSpeedLimit(roadTypeKey){
    if(!window._lastRouteInfo) return;
    const info=window._lastRouteInfo;
    const limits=SPEED_LIMITS[selectedVehicle]||SPEED_LIMITS['Car'];
    const newLimit=(limits&&limits[roadTypeKey])?limits[roadTypeKey]:60;
    speedLimit=newLimit;
    const label=info.roadTypeLabel||roadTypeKey;
    statusMessageElement.innerHTML=`🛣️ ${label} — Vehicle: <b>${selectedVehicle}</b> — Speed limit set to <b>${newLimit} km/h</b>`;
    speakAlert(`Simulated route classification: ${label}. For your ${selectedVehicle}, speed limit is ${newLimit} kilometers per hour.`);
    if(currentSpeed>speedLimit) showRouteAlert(`🚨 Over speed: ${currentSpeed} km/h > ${speedLimit} km/h`);
    else clearRouteAlert();
}

function showRouteAlert(txt){const el=document.getElementById('route-type-info');el.style.color='red';el.textContent=txt;}
function clearRouteAlert(){const el=document.getElementById('route-type-info');el.style.color='';if(window._lastRouteInfo) el.textContent=`🛣️ Detected (simulated): ${window._lastRouteInfo.roadTypeLabel}`;}
function checkSpeedAgainstLimit(speed){if(!window._lastRouteInfo) return;if(speed>speedLimit) showRouteAlert(`🚨 Over-speeding: ${speed} km/h > ${speedLimit} km/h`); else clearRouteAlert();}

/* Debug Access */
window._debug={getLastRoute:()=>window._lastRouteInfo,getSpeedLimit:()=>speedLimit};
/* ---------- Dark Mode Toggle ---------- */
const darkModeBtn = document.getElementById('dark-mode-btn');

// Check for saved user preference
if (localStorage.getItem('darkMode') === 'enabled') {
    document.body.classList.add('dark-mode');
    darkModeBtn.textContent = '☀️ Light Mode';
}

darkModeBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    darkModeBtn.textContent = isDark ? '☀️ Light Mode' : '🌙 Dark Mode';
    localStorage.setItem('darkMode', isDark ? 'enabled' : 'disabled');
});
