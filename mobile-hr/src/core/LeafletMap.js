// OpenStreetMap via Leaflet inside a WebView — no Google Maps API key needed (same map stack as the web console).
// Props: line = [[lat,lng],...]; markers = [{ lat, lng, color, text, label, id }]; onMarkerPress(id)
import React, { useEffect, useRef, useState } from "react";
import { View, StyleSheet } from "react-native";
import { WebView } from "react-native-webview";

const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;font-family:system-ui,sans-serif}
.pin{width:26px;height:26px;border-radius:50%;color:#fff;font:700 11px system-ui;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)}
.lbl{background:#fff;border:1px solid #D1D8DD;border-radius:3px;padding:0 4px;font:600 10px system-ui;white-space:nowrap;margin-top:2px}</style></head>
<body><div id="m"></div><script>
var map=L.map('m',{zoomControl:true}).setView([11.5886,43.1456],12);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap',maxZoom:19}).addTo(map);
var layer=L.layerGroup().addTo(map);
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
window.render=function(d){layer.clearLayers();var pts=[];
 if(d.line&&d.line.length>1){L.polyline(d.line,{color:'#2490EF',weight:4,opacity:.85}).addTo(layer);pts=pts.concat(d.line);}
 (d.markers||[]).forEach(function(m){var ic=L.divIcon({className:'',iconSize:[90,44],iconAnchor:[45,13],
   html:'<div style="display:flex;flex-direction:column;align-items:center"><div class="pin" style="background:'+m.color+'">'+esc(m.text)+'</div>'+(m.label?'<div class="lbl">'+esc(m.label)+'</div>':'')+'</div>'});
   L.marker([m.lat,m.lng],{icon:ic}).on('click',function(){window.ReactNativeWebView.postMessage(String(m.id))}).addTo(layer);pts.push([m.lat,m.lng]);});
 if(pts.length===1)map.setView(pts[0],15);else if(pts.length)map.fitBounds(L.latLngBounds(pts).pad(.15));};
window.ReactNativeWebView.postMessage('ready');
</script></body></html>`;

export default function LeafletMap({ line = [], markers = [], onMarkerPress, style }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`render(${JSON.stringify({ line, markers })});true;`);
  }, [ready, JSON.stringify(line), JSON.stringify(markers)]);

  return (
    <View style={[st.wrap, style]}>
      <WebView ref={ref} source={{ html, baseUrl: "https://localhost/" }} originWhitelist={["*"]} javaScriptEnabled domStorageEnabled
        onMessage={e => (e.nativeEvent.data === "ready" ? setReady(true) : onMarkerPress?.(e.nativeEvent.data))} />
    </View>
  );
}

const st = StyleSheet.create({ wrap: { height: 300, overflow: "hidden", backgroundColor: "#E8ECEF" } });
