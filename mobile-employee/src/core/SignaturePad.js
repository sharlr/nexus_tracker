// Finger signature: an HTML canvas inside a WebView; "save" writes a PNG file and returns its local uri
import React, { useRef } from "react";
import { View, StyleSheet } from "react-native";
import { WebView } from "react-native-webview";
import * as FileSystem from "expo-file-system";
import { useTranslation } from "react-i18next";
import { Button } from "./ui";
import { C } from "./theme";

const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<style>html,body{margin:0;height:100%;background:#fff;overflow:hidden;touch-action:none}canvas{width:100%;height:100%;display:block}</style></head>
<body><canvas id="c"></canvas><script>
const c=document.getElementById('c'),x=c.getContext('2d');let drawing=false,dirty=false;
function size(){const r=window.devicePixelRatio||1;c.width=c.clientWidth*r;c.height=c.clientHeight*r;x.scale(r,r);x.lineWidth=2.6;x.lineCap='round';x.lineJoin='round';x.strokeStyle='#1F272E';}
size();
const p=e=>{const t=e.touches?e.touches[0]:e,b=c.getBoundingClientRect();return[t.clientX-b.left,t.clientY-b.top]};
const down=e=>{e.preventDefault();drawing=true;const[a,b]=p(e);x.beginPath();x.moveTo(a,b);};
const move=e=>{if(!drawing)return;e.preventDefault();const[a,b]=p(e);x.lineTo(a,b);x.stroke();dirty=true;};
const up=()=>{drawing=false;};
c.addEventListener('touchstart',down,{passive:false});c.addEventListener('touchmove',move,{passive:false});c.addEventListener('touchend',up);
c.addEventListener('mousedown',down);c.addEventListener('mousemove',move);window.addEventListener('mouseup',up);
window.clearPad=()=>{x.clearRect(0,0,c.width,c.height);dirty=false;window.ReactNativeWebView.postMessage(JSON.stringify({type:'cleared'}));};
window.savePad=()=>{window.ReactNativeWebView.postMessage(JSON.stringify(dirty?{type:'png',data:c.toDataURL('image/png').split(',')[1]}:{type:'empty'}));};
</script></body></html>`;

export default function SignaturePad({ onSaved, onCleared }) {
  const { t } = useTranslation();
  const ref = useRef(null);

  const onMessage = async (e) => {
    const msg = JSON.parse(e.nativeEvent.data);
    if (msg.type === "png") {
      const uri = `${FileSystem.cacheDirectory}signature_${Date.now()}.png`;
      await FileSystem.writeAsStringAsync(uri, msg.data, { encoding: FileSystem.EncodingType.Base64 });
      onSaved(uri);
    } else if (msg.type === "cleared") onCleared?.();
  };

  return (
    <View>
      <View style={st.pad}>
        <WebView ref={ref} source={{ html }} onMessage={onMessage} scrollEnabled={false} originWhitelist={["*"]} style={{ backgroundColor: "#fff" }} />
      </View>
      <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
        <Button style={{ flex: 1, height: 40 }} kind="outline" title={t("Clear")} onPress={() => ref.current?.injectJavaScript("clearPad();true;")} />
        <Button style={{ flex: 1, height: 40 }} kind="outline" title={t("Use signature")} onPress={() => ref.current?.injectJavaScript("savePad();true;")} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  pad: { height: 170, borderWidth: 1, borderStyle: "dashed", borderColor: C.line, borderRadius: 8, overflow: "hidden" },
});
