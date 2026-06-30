import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
getDatabase,
ref,
onValue,
set
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
apiKey: "AIzaSyBbrSYhhFZLaVTjRZvBQa_0UgaoPzuohro",
authDomain: "monitoring-gempa-longsor.firebaseapp.com",
databaseURL: "https://monitoring-gempa-longsor-default-rtdb.asia-southeast1.firebasedatabase.app",
projectId: "monitoring-gempa-longsor",
storageBucket: "monitoring-gempa-longsor.firebasestorage.app",
messagingSenderId: "585687428996",
appId: "1:585687428996:web:d235777dc7e77c277bb7d1"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// ELEMENT

const soilEl = document.getElementById("soil");
const tiltEl = document.getElementById("tilt");
const xEl = document.getElementById("x");
const yEl = document.getElementById("y");
const zEl = document.getElementById("z");

const statusCard = document.getElementById("statusCard");
const statusText = document.getElementById("statusText");

const needle = document.getElementById("needle");

const muteBtn = document.getElementById("muteBtn");
const unmuteBtn = document.getElementById("unmuteBtn");

const logBody = document.getElementById("logBody");

// JAM REALTIME

setInterval(() => {

document.getElementById("clock").innerHTML =
new Date().toLocaleTimeString("id-ID");

},1000);

// CHART TILT

const tiltChart = new Chart(
document.getElementById("tiltChart"),
{
type:"line",

data:{
labels:[],
datasets:[
{
label:"Tilt",
data:[],
borderWidth:3,
tension:.4
}
]
},

options:{
responsive:true,
maintainAspectRatio:false
}
}
);

// CHART SOIL

const soilChart = new Chart(
document.getElementById("soilChart"),
{
type:"line",

data:{
labels:[],
datasets:[
{
label:"Soil",
data:[],
borderWidth:3,
tension:.4
}
]
},

options:{
responsive:true,
maintainAspectRatio:false
}
}
);

// FIREBASE LISTENER

onValue(ref(db), (snapshot)=>{

const data = snapshot.val();

if(!data) return;

// SENSOR

soilEl.innerHTML = data.soil ?? 0;

tiltEl.innerHTML =
Number(data.tilt ?? 0).toFixed(2) + "°";

xEl.innerHTML =
Number(data.x ?? 0).toFixed(2);

yEl.innerHTML =
Number(data.y ?? 0).toFixed(2);

zEl.innerHTML =
Number(data.z ?? 0).toFixed(2);

// STATUS

let status = data.status ?? "AMAN";

statusText.innerHTML = status;

statusCard.className = "status-card";

if(status === "AMAN")
{
statusCard.classList.add("aman");
}

else if(status === "WASPADA")
{
statusCard.classList.add("waspada");
}

else
{
statusCard.classList.add("bahaya");
}

// GAUGE

let angle =
Math.min(
Math.max((data.tilt ?? 0) * 8, -90),
90
);

needle.style.transform =
`translateX(-50%) rotate(${angle}deg)`;

// CHART

let time =
new Date().toLocaleTimeString();

// TILT

tiltChart.data.labels.push(time);

tiltChart.data.datasets[0].data.push(
data.tilt ?? 0
);

if(tiltChart.data.labels.length > 20)
{
tiltChart.data.labels.shift();
tiltChart.data.datasets[0].data.shift();
}

tiltChart.update();

// SOIL

soilChart.data.labels.push(time);

soilChart.data.datasets[0].data.push(
data.soil ?? 0
);

if(soilChart.data.labels.length > 20)
{
soilChart.data.labels.shift();
soilChart.data.datasets[0].data.shift();
}

soilChart.update();

// LOG

const row = `

<tr>
<td>${time}</td>
<td>${status}</td>
<td>${Number(data.tilt ?? 0).toFixed(2)}</td>
<td>${data.soil ?? 0}</td>
</tr>
`;

logBody.insertAdjacentHTML(
"afterbegin",
row
);

if(logBody.rows.length > 15)
{
logBody.deleteRow(15);
}

});

// MUTE

muteBtn.addEventListener(
"click",
()=>{

set(ref(db,"mute"),true);

alert("Alarm dimatikan");

}
);

// UNMUTE

unmuteBtn.addEventListener(
"click",
()=>{

set(ref(db,"mute"),false);

alert("Alarm diaktifkan");

}
);
