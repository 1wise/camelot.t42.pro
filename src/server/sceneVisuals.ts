import type { TrainingProfileId } from '../types/game';

const scenes: Record<TrainingProfileId, readonly string[]> = {
  data: [
    'Ground-level archive with rows of filing cabinets, index cards and a ledger on a long workbench',
    'Close view of a forensic worktable with two open ledgers, a brass magnifier and different paper trails',
    'Wide overhead view of a map table with connected evidence cards and a wall of shelves',
  ],
  systems: [
    'Machine workshop, side view of steel racks, cables, removable drive trays and a service bridge',
    'Alpine mountain service station, exposed mechanical equipment, snow beyond rectangular windows',
    'Close-up of a maintenance bench, opened chassis and circuit boards, warm amber task light',
  ],
  monitor: [
    'Observatory control room at night, horizontal rows of signal instruments and a wide window',
    'Close view of an analog oscilloscope and brass clocks on a desk, cyan pulses and shadow',
    'Open-air observation platform overlooking a valley with weather instruments and distant lights',
  ],
  penetration: [
    'Obsidian partition and a narrow glass doorway viewed from the side, reflected fox silhouette',
    'Top-down view of a geometric maze of low barriers and reflected paths, no roof',
    'Industrial test chamber with rectangular steel barriers, inspection lamp and fractured mirror',
  ],
};
export function scenePrompt(profile: TrainingProfileId, cue: string, level: number, variant: number) {
  const choices = scenes[profile];
  const setting = choices[Math.abs(variant) % choices.length];
  const atmosphere = level >= 2
    ? 'Surreal fractured reflections, dislocated colors, psychedelic graphic novel'
    : 'Lucid atmospheric graphic novel, painterly ink, restrained warm amber and cool shadows';
  // Keep the dominant setting at the beginning of the SD prompt; avoid burying it behind generic style.
  return {
    prompt: [setting, 'small red-gold fox, ' + atmosphere,
      'wide composition, strong foreground subject, no lettering',
      'Narrative detail: ' + cue.slice(0, 260)].join(', '),
    negative: 'chapel, cathedral, church, vaulted ceiling, gothic arches, religious architecture, ceiling-only view, text, logo, watermark, blurry, low contrast, plastic 3d render',
  };
}

/** Three framing variants for each discipline; no shared architectural vault. */
export function sceneBackdrop(profile: TrainingProfileId, variant: number,
  color: {wall:string; accent:string; secondary:string; mist:string}, horizon: number): string[] {
  const v = Math.abs(variant) % 3, a = color.accent, b = color.secondary, w = color.wall, m = color.mist;
  const result: string[] = [];
  const rect = (x:number,y:number,width:number,height:number,fill=w,stroke=a) =>
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="4" fill="${fill}" stroke="${stroke}" stroke-opacity=".55"/>`;
  if (profile === 'data') {
    if (v === 1) {
      result.push(`<polygon points="100,180 1120,180 1220,420 60,420" fill="${m}" stroke="${a}"/>`);
      for (let i=0;i<6;i++) result.push(rect(190+i*150,225+(i%2)*40,95,108,w,b));
    } else {
      for(let i=0;i<(v===0?7:4);i++) {
        const x=50+i*(v===0?175:300),y=v===0?70:120;
        result.push(rect(x,y,140,285,m));
        for(let j=0;j<5;j++) {
          result.push(rect(x+8,y+10+j*53,124,43,w,b));
          result.push(rect(x+49,y+24+j*53,40,5,a,a));
        }
      }
    }
  } else if(profile==='systems') {
    if(v===1) {
      result.push(`<polygon points="0,175 250,40 510,195 670,50 1050,210 1280,80 1280,430 0,430" fill="${m}" stroke="${b}"/>`);
      result.push(rect(380,165,520,250,w,b));
    }
    for(let i=0;i<(v===2?3:5);i++) {
      const x=95+i*(v===2?330:225), y=v===2?180:95;
      result.push(rect(x,y,v===2?290:145,260,m,b));
      for(let j=0;j<5;j++) {
        result.push(rect(x+12,y+12+j*45,v===2?260:120,32,w,a));
        result.push(`<circle cx="${x+30}" cy="${y+27+j*45}" r="3" fill="${a}"/>`);
      }
    }
  } else if(profile==='monitor') {
    if(v===2) {
      result.push(`<path d="M0 300 L240 120 440 310 690 95 960 290 1280 130 V450 H0Z" fill="${m}" stroke="${b}"/>`);
      for(let i=0;i<4;i++) result.push(`<path d="M${170+i*300} 155 v200 l-50 70 m50 -70 l50 70" stroke="${a}" fill="none" stroke-width="4"/>`);
    } else {
      for(let i=0;i<(v===1?2:4);i++) {
        const x=90+i*(v===1?580:300), y=v===1?110:95, width=v===1?510:260;
        result.push(rect(x,y,width,230,w,b));
        result.push(`<path d="M${x+15} ${y+125} h40 l18 -55 24 110 22 -82 22 27 h${width-160}" fill="none" stroke="${a}" stroke-width="3"/>`);
      }
    }
  } else {
    for(let i=0;i<(v===1?8:5);i++) {
      const x=55+i*(v===1?155:235), y=(v===2?150:70)+(i%2)*110;
      if(v===1) result.push(rect(x,y,110,200,m,b));
      else result.push(`<polygon points="${x},${y} ${x+125},${y+45} ${x+125},${horizon} ${x},${horizon-55}" fill="${m}" stroke="${a}" stroke-opacity=".7"/>`);
    }
  }
  return result;
}

/** SD may return bare base64 or a data URL. Never label an empty/invalid result as an image. */
export function imageDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const match = raw.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  const value = match ? match[2] : raw;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length < 16 || value.length % 4 !== 0) return null;
  const buf = Buffer.from(value, 'base64');
  const mime = buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'image/png'
    : buf[0]===255 && buf[1]===216 && buf[2]===255 ? 'image/jpeg'
    : buf.toString('ascii',0,4)==='RIFF' && buf.toString('ascii',8,12)==='WEBP' ? 'image/webp' : null;
  return mime ? `data:${mime};base64,${value}` : null;
}
