"use client";

import { ChangeEvent, useCallback, useEffect, useRef, useState } from "react";

type Look = { name: string; filter: string; wash: string; colour: string; grain?: number };
const LOOKS: Look[] = [
  { name: "Booking B&W", filter: "grayscale(1) contrast(1.2) brightness(.9) sepia(.06)", wash: "rgba(38,39,37,.15)", colour: "#474b48", grain: .23 },
  { name: "Faded Inmate", filter: "grayscale(.72) sepia(.32) saturate(.62) contrast(1.1) brightness(.91)", wash: "rgba(104,87,62,.16)", colour: "#75654e", grain: .2 },
  { name: "Sodium Yard", filter: "sepia(.45) saturate(.82) contrast(1.18) brightness(.88) hue-rotate(-8deg)", wash: "rgba(141,104,47,.18)", colour: "#9b713c", grain: .2 },
  { name: "Contraband Flash", filter: "grayscale(.36) saturate(.7) contrast(1.35) brightness(.95)", wash: "rgba(184,194,182,.1)", colour: "#69736d", grain: .18 },
  { name: "Blue Steel", filter: "grayscale(.62) saturate(.62) contrast(1.18) brightness(.88) hue-rotate(16deg)", wash: "rgba(49,75,85,.2)", colour: "#4c6670", grain: .21 },
];
const SIZE = 760;

function shufflePoses() {
  const poses = Array.from({ length: 8 }, (_, index) => index + 1);
  for (let index = poses.length - 1; index > 0; index--) {
    const target = Math.floor(Math.random() * (index + 1));
    [poses[index], poses[target]] = [poses[target], poses[index]];
  }
  return poses;
}

const imageFrom = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The image could not be opened."));
    image.src = src;
  });

function grain(ctx: CanvasRenderingContext2D, width: number, height: number, opacity = .13) {
  const layer = document.createElement("canvas");
  layer.width = layer.height = 180;
  const layerCtx = layer.getContext("2d");
  if (!layerCtx) return;
  const data = layerCtx.createImageData(180, 180);
  for (let i = 0; i < data.data.length; i += 4) {
    const value = Math.random() > .5 ? 245 : 22;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = value;
    data.data[i + 3] = Math.random() * 255;
  }
  layerCtx.putImageData(data, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = opacity;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(layer, 0, 0, width, height);
  ctx.restore();
}

function develop(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  look: Look,
  mirror = false,
) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not process this photo.");
  const side = Math.min(sourceWidth, sourceHeight);
  const sx = (sourceWidth - side) / 2;
  const sy = (sourceHeight - side) / 2;
  ctx.filter = look.filter;
  if (mirror) {
    ctx.translate(SIZE, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, sx, sy, side, side, 0, 0, SIZE, SIZE);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = "none";
  ctx.globalCompositeOperation = "soft-light";
  ctx.fillStyle = look.wash;
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.globalCompositeOperation = "source-over";
  grain(ctx, SIZE, SIZE, look.grain ?? .13);
  return canvas.toDataURL("image/jpeg", .92);
}

export default function Home() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [cameraMessage, setCameraMessage] = useState("Waiting for camera permission…");
  const [lookIndex, setLookIndex] = useState(0);
  const [shotCount, setShotCount] = useState<2 | 4>(4);
  const [poseOrder, setPoseOrder] = useState<number[]>(() => shufflePoses());
  const [bookingNumber, setBookingNumber] = useState(() => Math.floor(10000 + Math.random() * 89999));
  const [photos, setPhotos] = useState<string[]>([]);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [stripBlob, setStripBlob] = useState<Blob | null>(null);
  const [stripUrl, setStripUrl] = useState("");
  const [scrapbookBlob, setScrapbookBlob] = useState<Blob | null>(null);
  const [scrapbookUrl, setScrapbookUrl] = useState("");
  const [exportMode, setExportMode] = useState<"strip" | "scrapbook">("strip");
  const [building, setBuilding] = useState(false);
  const [message, setMessage] = useState("");
  const look = LOOKS[lookIndex];
  const poseNumber = poseOrder[Math.min(photos.length, shotCount - 1)];
  const activeBlob = exportMode === "scrapbook" ? scrapbookBlob : stripBlob;
  const activeUrl = exportMode === "scrapbook" ? scrapbookUrl : stripUrl;

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraMessage("Waiting for camera permission…");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setReady(true);
      }
    } catch {
      setReady(false);
      setCameraMessage("Allow camera access, or upload a photo instead.");
    }
  }, [stopCamera]);

  useEffect(() => {
    void startCamera();
    return stopCamera;
  }, [startCamera, stopCamera]);

  useEffect(() => () => {
    if (stripUrl) URL.revokeObjectURL(stripUrl);
    if (scrapbookUrl) URL.revokeObjectURL(scrapbookUrl);
  }, [scrapbookUrl, stripUrl]);

  const addPhoto = useCallback((photo: string) => {
    setPhotos(current => current.length < shotCount ? [...current, photo] : current);
    setStripBlob(null);
    setScrapbookBlob(null);
    if (stripUrl) URL.revokeObjectURL(stripUrl);
    if (scrapbookUrl) URL.revokeObjectURL(scrapbookUrl);
    setStripUrl("");
    setScrapbookUrl("");
    setMessage("");
  }, [scrapbookUrl, shotCount, stripUrl]);

  const capture = useCallback(() => {
    const video = videoRef.current;
    if (!video || !ready || photos.length >= shotCount) return;
    addPhoto(develop(video, video.videoWidth, video.videoHeight, look, true));
  }, [addPhoto, look, photos.length, ready, shotCount]);

  const takePhoto = () => {
    if (!ready || countdown !== null || photos.length >= shotCount) return;
    let number = 3;
    setCountdown(number);
    const timer = window.setInterval(() => {
      number -= 1;
      if (number < 1) {
        window.clearInterval(timer);
        setCountdown(null);
        capture();
      } else setCountdown(number);
    }, 850);
  };

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || photos.length >= shotCount) return;
    const url = URL.createObjectURL(file);
    try {
      const image = await imageFrom(url);
      addPhoto(develop(image, image.naturalWidth, image.naturalHeight, look));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  const makeStrip = useCallback(async () => {
    if (photos.length !== shotCount || building) return;
    setBuilding(true);
    setMessage("");
    try {
      const width = 1060, margin = 60, gap = 28, header = 155, footer = 185;
      const photoSize = 620;
      const monkeySize = 292;
      const pairGap = 28;
      const height = header + footer + photoSize * shotCount + gap * (shotCount - 1);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not prepare your strip.");
      const background = ctx.createLinearGradient(0, 0, width, height);
      background.addColorStop(0, "#d8d8cf");
      background.addColorStop(.52, "#bfc2bc");
      background.addColorStop(1, "#929893");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#171a18";
      ctx.textAlign = "center";
      ctx.font = "800 40px Arial, sans-serif";
      ctx.fillText("ALCATRAZ MONKEY UNIT", width / 2, 65);
      ctx.font = "18px ui-monospace, monospace";
      ctx.fillText(`BOOKING NO. ${bookingNumber} · ${look.name.toUpperCase()}`, width / 2, 108);
      const images = await Promise.all(photos.map(imageFrom));
      const monkeyImages = await Promise.all(
        poseOrder.slice(0, shotCount).map(pose => imageFrom(`/poses/pose-${pose}.jpg`)),
      );
      images.forEach((image, index) => {
        const y = header + index * (photoSize + gap);
        ctx.fillStyle = "rgba(38,48,43,.16)";
        ctx.fillRect(margin + 9, y + 10, photoSize, photoSize);
        ctx.drawImage(image, margin, y, photoSize, photoSize);
        const monkeyX = margin + photoSize + pairGap;
        const monkeyY = y + (photoSize - monkeySize) / 2;
        ctx.save();
        ctx.filter = look.filter;
        ctx.drawImage(monkeyImages[index], monkeyX, monkeyY, monkeySize, monkeySize);
        ctx.restore();
        ctx.strokeStyle = "rgba(41,49,44,.38)";
        ctx.lineWidth = 3;
        ctx.strokeRect(monkeyX, monkeyY, monkeySize, monkeySize);
        ctx.fillStyle = "#29302c";
        ctx.textAlign = "center";
        ctx.font = "16px ui-monospace, monospace";
        ctx.fillText(`POSE FILE ${String(poseOrder[index]).padStart(2, "0")}`, monkeyX + monkeySize / 2, monkeyY + monkeySize + 27);
      });
      const footerY = height - footer;
      ctx.fillStyle = look.colour;
      ctx.fillRect(margin, footerY + 45, 115, 9);
      ctx.fillRect(width - margin - 115, footerY + 45, 115, 9);
      ctx.fillStyle = "#29302c";
      ctx.font = "italic 31px Georgia, serif";
      ctx.fillText("charged with excessive monkey business", width / 2, footerY + 58);
      ctx.font = "18px ui-monospace, monospace";
      ctx.fillText(`INMATE NO. ${bookingNumber} · ${new Date().toLocaleDateString()}`, width / 2, footerY + 112);
      ctx.font = "13px ui-monospace, monospace";
      ctx.letterSpacing = "1.5px";
      ctx.globalAlpha = .68;
      ctx.fillText("by @tipandtale", width / 2, footerY + 151);
      ctx.globalAlpha = 1;
      ctx.letterSpacing = "0px";
      grain(ctx, width, height, .08);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(result => result ? resolve(result) : reject(new Error("Export failed.")), "image/png"),
      );

      const scrapbook = document.createElement("canvas");
      scrapbook.width = 1500;
      scrapbook.height = 1500;
      const book = scrapbook.getContext("2d");
      if (!book) throw new Error("Could not create scrapbook mode.");
      const desk = book.createLinearGradient(0, 0, 1500, 1500);
      desk.addColorStop(0, "#5d6462");
      desk.addColorStop(.52, "#3f4544");
      desk.addColorStop(1, "#252a29");
      book.fillStyle = desk;
      book.fillRect(0, 0, 1500, 1500);
      for (let i = 0; i < 12000; i++) {
        const pale = Math.random() > .5 ? 205 : 18;
        book.fillStyle = `rgba(${pale},${pale},${pale},${Math.random() * .045})`;
        book.fillRect(Math.random() * 1500, Math.random() * 1500, Math.random() * 4 + 1, Math.random() * 4 + 1);
      }
      book.strokeStyle = "rgba(238,239,228,.55)";
      book.fillStyle = "rgba(238,239,228,.72)";
      book.lineWidth = 4;
      book.font = "22px ui-monospace, monospace";
      book.textAlign = "left";
      for (let y = 210, feet = 7; y < 1400; y += 145, feet--) {
        book.beginPath();
        book.moveTo(100, y);
        book.lineTo(1400, y);
        book.stroke();
        book.fillText(`${feet}'0"`, 112, y - 12);
      }
      book.textAlign = "center";
      book.font = "700 34px ui-monospace, monospace";
      book.fillText("ALCATRAZ FEDERAL PENITENTIARY", 750, 72);
      book.font = "20px ui-monospace, monospace";
      book.fillText(`BOOKING NO. ${bookingNumber} · POSE OFFENDER`, 750, 112);
      book.fillStyle = "rgba(12,15,14,.88)";
      book.fillRect(0, 0, 72, 1500);
      book.fillRect(1428, 0, 72, 1500);
      book.strokeStyle = "rgba(200,205,198,.6)";
      book.lineWidth = 12;
      for (let x = 20; x < 1500; x += 1450) {
        book.beginPath();
        book.moveTo(x + 16, 0);
        book.lineTo(x + 16, 1500);
        book.stroke();
      }
      const scale = Math.min(770 / width, 1180 / height);
      const printedWidth = width * scale;
      const printedHeight = height * scale;
      book.save();
      book.translate(760, 735);
      book.rotate(-.025);
      book.shadowColor = "rgba(0,0,0,.55)";
      book.shadowBlur = 42;
      book.shadowOffsetX = 25;
      book.shadowOffsetY = 31;
      book.fillStyle = "#d8d8d0";
      book.fillRect(-printedWidth / 2 - 22, -printedHeight / 2 - 22, printedWidth + 44, printedHeight + 44);
      book.shadowColor = "transparent";
      book.drawImage(canvas, -printedWidth / 2, -printedHeight / 2, printedWidth, printedHeight);
      book.restore();
      book.fillStyle = "rgba(9,12,11,.92)";
      book.fillRect(335, 1320, 830, 112);
      book.strokeStyle = "#e7e7dd";
      book.lineWidth = 3;
      book.strokeRect(348, 1333, 804, 86);
      book.fillStyle = "#ecece4";
      book.font = "700 29px ui-monospace, monospace";
      book.textAlign = "center";
      book.fillText("ALCATRAZ · MONKEY BUSINESS UNIT", 750, 1370);
      book.font = "20px ui-monospace, monospace";
      book.fillText(`INMATE ${bookingNumber} · NO GOOD POSES LEFT BEHIND`, 750, 1405);
      book.font = "14px ui-monospace, monospace";
      book.globalAlpha = .68;
      book.fillText("by @tipandtale", 750, 1464);
      book.globalAlpha = 1;
      const vignette = book.createRadialGradient(750, 750, 420, 750, 750, 980);
      vignette.addColorStop(0, "rgba(20,15,10,0)");
      vignette.addColorStop(1, "rgba(20,15,10,.36)");
      book.fillStyle = vignette;
      book.fillRect(0, 0, 1500, 1500);
      grain(book, 1500, 1500, .14);
      const scrapbookResult = await new Promise<Blob>((resolve, reject) =>
        scrapbook.toBlob(result => result ? resolve(result) : reject(new Error("Cellblock export failed.")), "image/jpeg", .94),
      );

      if (stripUrl) URL.revokeObjectURL(stripUrl);
      if (scrapbookUrl) URL.revokeObjectURL(scrapbookUrl);
      setStripBlob(blob);
      setScrapbookBlob(scrapbookResult);
      setStripUrl(URL.createObjectURL(blob));
      setScrapbookUrl(URL.createObjectURL(scrapbookResult));
      setExportMode("strip");
      setMessage("Your photo strip is ready.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not create the strip.");
    } finally {
      setBuilding(false);
    }
  }, [bookingNumber, building, look, photos, poseOrder, scrapbookUrl, shotCount, stripUrl]);

  useEffect(() => {
    if (photos.length === shotCount && !stripBlob) void makeStrip();
  }, [makeStrip, photos.length, shotCount, stripBlob]);

  const download = () => {
    if (!activeUrl) return;
    const link = document.createElement("a");
    link.href = activeUrl;
    link.download = exportMode === "scrapbook"
      ? `cellfie-cellblock-${Date.now()}.jpg`
      : `cellfie-booking-strip-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const saveOrShare = async () => {
    if (!activeBlob) return;
    const isScrapbook = exportMode === "scrapbook";
    const file = new File(
      [activeBlob],
      isScrapbook ? "cellfie-cellblock.jpg" : "cellfie-booking-strip.png",
      { type: isScrapbook ? "image/jpeg" : "image/png" },
    );
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "My Cellfie by @tipandtale" });
        return;
      } catch { return; }
    }
    download();
    setMessage("Saved as a PNG. On mobile, find it in Downloads.");
  };

  const print = () => {
    if (!activeUrl) return;
    const win = window.open("", "_blank", "width=680,height=900");
    if (!win) return setMessage("Allow pop-ups to open the print window.");
    win.document.write(`<!doctype html><title>Print strip</title><style>@page{margin:8mm}body{margin:0;display:grid;place-items:center}img{max-height:96vh;max-width:100%}</style><img src="${activeUrl}" alt="Photo strip">`);
    win.document.close();
    const image = win.document.querySelector("img");
    if (image) image.onload = () => setTimeout(() => win.print(), 180);
  };

  const reset = () => {
    setPhotos([]);
    setPoseOrder(shufflePoses());
    setBookingNumber(Math.floor(10000 + Math.random() * 89999));
    setStripBlob(null);
    setScrapbookBlob(null);
    if (stripUrl) URL.revokeObjectURL(stripUrl);
    if (scrapbookUrl) URL.revokeObjectURL(scrapbookUrl);
    setStripUrl("");
    setScrapbookUrl("");
    setMessage("");
  };

  return (
    <main className="shell" style={{ "--accent": look.colour } as React.CSSProperties}>
      <header>
        <div><p className="eyebrow">Alcatraz Monkey Unit</p><h1>Booking booth</h1></div>
          <p className="counter"><b>{photos.length}</b> / {shotCount} mugshots</p>
      </header>

      <section className="workspace">
        <div className="camera-side">
          <div className="camera">
            <video ref={videoRef} muted playsInline style={{ filter: look.filter }} />
            <div className="wash" style={{ background: look.wash }} />
            <div className="noise" style={{ opacity: look.grain ? .42 : .24 }} />
            {ready && photos.length < shotCount && <div className="pose-guide">
              <img src={`/poses/pose-${poseNumber}.jpg`} alt={`Monkey pose reference ${poseNumber}`} />
              <div><span>POSE FILE {String(poseNumber).padStart(2, "0")}</span><strong>Copy the inmate</strong></div>
            </div>}
            {!ready && <div className="camera-empty"><span>◌</span><h2>Camera preview</h2><p>{cameraMessage}</p><button onClick={() => void startCamera()}>Try camera again</button></div>}
            {countdown !== null && <div className="countdown">{countdown}</div>}
            <p className="view-label">{look.name} · grain 35mm</p>
          </div>
          <div className="controls">
            <button className="shutter" disabled={!ready || photos.length === shotCount} onClick={takePhoto}><i />Take photo</button>
            <button className="outline" disabled={photos.length === shotCount} onClick={() => fileRef.current?.click()}>Upload instead</button>
            <input ref={fileRef} type="file" hidden accept="image/*" onChange={upload} />
          </div>
        </div>

        <aside>
          <p className="eyebrow">Strip length</p>
          <div className="length-options" aria-label="Choose photo strip length">
            {[2, 4].map(count => <button
              key={count}
              className={shotCount === count ? "active" : ""}
              aria-pressed={shotCount === count}
              onClick={() => {
                setShotCount(count as 2 | 4);
                setPhotos([]);
                setPoseOrder(shufflePoses());
                setBookingNumber(Math.floor(10000 + Math.random() * 89999));
                setStripBlob(null);
                setScrapbookBlob(null);
                if (stripUrl) URL.revokeObjectURL(stripUrl);
                if (scrapbookUrl) URL.revokeObjectURL(scrapbookUrl);
                setStripUrl("");
                setScrapbookUrl("");
                setMessage("");
              }}
            >{count} photos</button>)}
          </div>
          <p className="eyebrow">Booking camera</p>
          <h2>Choose your evidence grade</h2>
          <div className="looks">
            {LOOKS.map((item, index) => <button key={item.name} className={index === lookIndex ? "active" : ""} aria-pressed={index === lookIndex} onClick={() => setLookIndex(index)}><i style={{ background: item.colour }} />{item.name}</button>)}
          </div>
          <div className="contact-sheet">
            {Array.from({ length: shotCount }, (_, index) => <div className="shot" key={index}>
              {photos[index] ? <><img src={photos[index]} alt={`Moment ${index + 1}`} /><button aria-label={`Remove photo ${index + 1}`} onClick={() => {
                setPhotos(current => current.filter((_, i) => i !== index));
                setStripBlob(null);
                setScrapbookBlob(null);
                if (stripUrl) URL.revokeObjectURL(stripUrl);
                if (scrapbookUrl) URL.revokeObjectURL(scrapbookUrl);
                setStripUrl("");
                setScrapbookUrl("");
              }}>×</button></> : <span>{String(index + 1).padStart(2, "0")}</span>}
            </div>)}
          </div>
          <div className="make">
            <button disabled={photos.length !== shotCount || building} onClick={() => void makeStrip()}>{building ? "Processing evidence…" : "Process booking strip"}</button>
            <p>{message || `${shotCount} mugshots become one printable evidence strip.`}</p>
          </div>
        </aside>
      </section>

      {stripUrl && <section className="result">
        <div>
          <p className="eyebrow">Evidence processed</p>
          <h2>Your record is ready.</h2>
          <p>The booking grade, grain and randomly assigned monkey accomplices are baked into the file.</p>
          <div className="export-options" aria-label="Choose export style">
            <button className={exportMode === "strip" ? "active" : ""} aria-pressed={exportMode === "strip"} onClick={() => setExportMode("strip")}>Booking strip</button>
            <button className={exportMode === "scrapbook" ? "active" : ""} aria-pressed={exportMode === "scrapbook"} onClick={() => setExportMode("scrapbook")}>Cellblock mugshot</button>
          </div>
          <div className="result-actions">
            <button className="dark" onClick={saveOrShare}>Save / share</button>
            <button className="outline" onClick={download}>Download {exportMode === "scrapbook" ? "JPG" : "PNG"}</button>
            <button className="outline" onClick={print}>Print</button>
            <button className="link" onClick={reset}>Start over</button>
          </div>
        </div>
        <div className={exportMode === "scrapbook" ? "strip scrapbook-preview" : "strip"}>
          <img src={activeUrl} alt={exportMode === "scrapbook" ? "Alcatraz cellblock-style mugshot scene" : "Finished booking strip"} />
        </div>
      </section>}

      <footer><span>Photos stay on your device.</span><span>No monkeys were successfully rehabilitated. · by @tipandtale</span></footer>
    </main>
  );
}
