/* Photo annotations use the original 900 × 1200 camera coordinates.
   A dot locates equipment. A quadratic arrow shows travel only where the camera
   can distinguish it. Free weights and cables get a separate body diagram. */
(function () {
  "use strict";
  const bench = { center: 49, pins: [[241,487], [635,484], [97,799]] };
  const pair = { center: 48, pins: [[301,486], [517,483]] };
  const cable = { center: 51, pins: [[254,503], [273,819]] };
  const photos = {
    "machine-chest-press": { center: 46, paths: [[319,512,387,578,478,606], [654,511,730,578,820,606]] },
    "incline-dumbbell-press": bench,
    "pec-deck-fly": { center: 45, paths: [[350,650,404,716,509,705], [782,651,715,716,606,705]], pins: [[501,354],[718,365]] },
    "kneeling-cable-pulldown": { center: 43, pins: [[216,502],[291,506]], pinSize: 13, paths: [[255,548,277,620,318,699]] },
    "chest-supported-row": { center: 43, paths: [[448,257,353,248,258,304], [577,265,513,359,404,397]] },
    "straight-arm-pulldown": { center: 46, paths: [[252,500,466,581,404,737]] },
    "seated-dumbbell-press": bench,
    "dumbbell-lateral-raise": pair,
    "reverse-pec-deck": { center: 45, paths: [[509,705,404,716,350,650], [606,705,715,716,782,651]], pins: [[501,354],[718,365]] },
    "standing-dumbbell-curl": pair,
    "hammer-curl": pair,
    "cable-triceps-pushdown": cable,
    "dumbbell-kickback": { center: 48, pins: [[419,488]] },
    "leg-press": { center: 41, pins: [[418,181]] },
    "lying-leg-curl": { center: 64, paths: [[205,941,31,699,289,511]], pins: [[288,712]] },
    "dumbbell-romanian-deadlift": pair,
    "single-leg-dumbbell-calf-raise": { center: 48, pins: [[351,632]] },
  };

  const accent = "#ff763f";
  const steel = "#676769";
  const rubber = "#464749";
  const trim = "#aaa9a8";
  const cloth = "#d2d1cf";
  const skin = "#eceae7";
  const path = (d, fill, stroke="none", width=0) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const line = (a,b,width,color) => path(`M${a}L${b}`, "none", color, width);
  const dot = ([x,y],r,fill,edge="none",width=0) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${edge}" stroke-width="${width}"/>`;
  const angle = (a,b) => Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
  const length = (a,b) => Math.hypot(b[0]-a[0],b[1]-a[1]);
  const shift = ([x,y],dx,dy) => [x+dx,y+dy];
  const polar = ([x,y],r,degrees) => {
    const t = degrees*Math.PI/180;
    return [x+r*Math.cos(t), y+r*Math.sin(t)];
  };
  const rotate = ([x,y],deg,content) => `<g transform="translate(${x} ${y}) rotate(${deg})">${content}</g>`;
  const ring = (p, r=23) => dot(p,r,"#14171ea6","#fff",5)+dot(p,r*.56,accent);
  function arrow([x,y,cx,cy,u,v],size=1) {
    const d = `M${x},${y}Q${cx},${cy} ${u},${v}`;
    const heading = angle([cx,cy],[u,v]);
    const wings = `M${polar([u,v],11*size,heading-145)}L${u},${v}L${polar([u,v],11*size,heading+145)}`;
    return path(d + wings,"none","#11151caa",5.2*size) + path(d + wings,"none",accent,3.1*size);
  }
  const reverseArrow = ([x,y,cx,cy,u,v], size) => arrow([u,v,cx,cy,x,y],size);
  const noArrow = () => "";
  function photoStage(photo, item, icon) {
    const {center,pins=[],paths=[]} = photo;
    return `<div class="stage">
      <a href="${item.image}" target="_blank" rel="noopener" aria-label="Открыть исходное фото крупно">
        <span class="photo-plane" style="--center: -${center}%">
          <img alt="" width="900" height="1200" src="${item.image}">
          <svg class="map" viewBox="0 0 900 1200" aria-hidden="true">
            ${pins.map(p=>ring(p,photo.pinSize)).join("")}
            ${paths.map(p=>`<g class="photo-arrow">${arrow(p,3.4)}</g>${ring(p)}<circle class="glide" r="16" fill="white" stroke="#211309" stroke-width="5" cx="${p[0]}" cy="${p[1]}"/>`).join("")}
          </svg>
        </span>
        <span class="zoom">${icon("enlarge")}</span>
      </a>
      ${paths.length ? '<button class="round motion-control" type="button"></button>' : ""}
    </div><p class="photo-tip"><strong></strong> <span></span></p>`;
  }

  // A side-view arm or leg is solved as two rigid links, with a fixed bend direction.
  function joint(start, end, upper, lower, bend) {
    const d = Math.max(.01,length(start,end));
    const along = (d*d+upper*upper-lower*lower)/(2*d);
    const across = Math.sqrt(Math.max(0, upper*upper-along*along));
    return polar(polar(start,along,angle(start,end)),across,angle(start,end)+bend*90);
  }
  function limb(a,b,r1,r2,color) {
    const r = length(a,b);
    return rotate(a,angle(a,b),path(
      `M0 -${r1} Q${r*.43} -${r1*1.23} ${r} -${r2} A${r2},${r2} 0 0 1 ${r},${r2} Q${r*.4} ${r1*1.25} 0 ${r1} A${r1},${r1} 0 0 1 0,-${r1}Z`,
      color,"#1d212924",.95));
  }
  function body(hip, shoulder, front=false, waistband=steel, headForward=5) {
    const d = length(hip,shoulder);
    const w = front ? 30 : 19;
    const head = front ? 0 : headForward;
    const torso = path(`M-${w*.76} 0 Q-${w*.62} -${d*.35} -${w} -${d-6} Q-${w+1} -${d+7} 0 -${d+11} Q${w+10} -${d+9} ${w} -${d-16} Q${w*.6} -${d*.31} ${w*.73} 0Z`,cloth);
    return rotate(hip,angle(hip,shoulder)+90,
      line([0,-d],[head,-d-20],15,skin) + torso +
      rotate([head,-d-29],0,front ?
        path("M-13 -5Q-13 -17 0 -16T13 -5L12 5L6 14L0 16L-6 14L-12 5Z",skin)+
        path("M-13 1L-15 -9Q-14 -16 -3 -17Q10 -19 14 -11L14 0L10 -8L2 -6L-9 -8Z",steel) :
        path("M-13 -4Q-12 -16 2 -15Q12 -14 13 -5L13 -1L17 5L13 5L11 14L3 15L-11 8Z",skin)+
        path("M-11 8Q-17 -1 -14 -10Q-13 -17 -2 -17L14 -16L12 -10L5 -7L2 -1L0 0Q-5 -5 -4 4Z",steel)+
        path("M-2 6L5 10L12 9L11 14L3 15L-2 12Z",trim)) +
      path(`M-${w*.82} -6 H${w*.81} L${w*.78} 12 Q0 18 -${w*.8} 11Z`,waistband));
  }
  function arm(s,e,h,grip="handle") {
    const upper = limb(s,e,10.6,6.2,skin)+limb(s,polar(s,length(s,e)*.27,angle(s,e)),11.4,10.1,cloth);
    const fore = limb(e,h,6.9,4.6,skin);
    return upper+fore+dot(h,6.4,skin)+handle(h,grip);
  }
  function handle(h,kind) {
    if (kind === "empty") return "";
    if (kind === "db") return dot(h,12,"#393737",accent,2.8)+dot(h,4,accent);
    if (kind === "bar") return line(shift(h,-12,0),shift(h,12,0),5,"#bababa") +
      [-12,12].map(x => line(shift(h,x,-7),shift(h,x,7),6,accent)).join("");
    return dot(h,6,accent,"#242729",1.8);
  }
  function leg(hip,knee,ankle,foot=0) {
    const shoe=path("M-6 -4L5 -4 Q10 1 18 2 Q23 3 23 8 H-7Z",skin)+line([-6,9],[22,9],2.3,trim);
    return limb(hip,knee,13,9,steel)+limb(knee,ankle,9,5,trim)+
      rotate(ankle,foot==="left"?0:foot,foot==="left"?'<g transform="scale(-1 1)">'+shoe+'</g>':shoe);
  }
  function seat(hip,shoulder) {
    return line(shift(hip,10,5),[hip[0]+10,288],9,rubber)+line(shift(hip,-19,19),shift(hip,48,19),12,steel)+
      line(shift(hip,-23,10),shift(shoulder,-24,-12),12,steel);
  }
  function station(x,y,end) {
    return line([x,26],[x,288],10,rubber)+line([x,y],end,2,trim)+dot([x,y],9,steel,trim,2)+dot([x,y],3,rubber);
  }
  function sidePress(id,t,other=false,travel=arrow) {
    const row = id === "chest-supported-row";
    const incline = id === "incline-dumbbell-press";
    const hip = incline ? [201,214] : [145,215];
    const s = incline ? [116,165] : row ? [157,121] : [141,121];
    const legs = leg(hip,shift(hip,68,0),shift(hip,75,64));
    if (incline) {
      const hand = [163-32*t,145-84*t];
      const elbow = joint(s,hand,51,55,1);
      return line([176,231],[176,288],10,rubber)+line([66,161],[200,239],13,steel)+
        line([195,233],[250,233],12,steel)+legs+body(hip,s)+arm(s,elbow,hand,"db")+travel([186,143,190,88,161,64]);
    }
    const pivot = row ? [238,274] : [198,37];
    const hand = row ? polar(pivot,143,-80-32*t) : polar(pivot,108,99-37*t);
    const elbow = joint(s,hand,55,54,1);
    const pad = row ? line([182,125],[177,173],14,"#919191")+line([177,164],[177,229],7,rubber) : "";
    const motion = row ? [263,111,227,106,189,124] : [181,117,220,123,245,111];
    const support = row ? line([118,234],[188,234],12,steel)+line([150,234],[150,288],10,rubber)+line([192,290],[252,290],6,steel) : seat(hip,s);
    return support+line(pivot,hand,7,steel)+dot(pivot,7,trim)+pad+legs+body(hip,s)+
      arm(s,elbow,hand)+travel(motion);
  }
  function fly(t,reverse,travel=arrow) {
    const origin=[200,188];
    const padY=reverse ? 149 : 222;
    let art=line([154,padY],[246,padY],13,steel)+limb([162,188],[238,188],16,16,cloth)+
      dot(origin,23,skin,"#959595",2)+path("M194 168L200 159 206 168Z",skin)+dot([200,191],21,steel);
    for (const sign of [-1,1]) {
      const a=(point,r,degrees) => polar(point,r,sign>0 ? -degrees : degrees-180);
      const s=shift(origin,sign*37,0);
      const elbow=a(s,57,5+t*85);
      const hand=a(elbow,57,24+t*85);
      art += arm(s,elbow,hand);
      const left = [200+sign*134,133], right = [200+sign*25,53];
      art += travel([...(reverse ? right : left),200+sign*115,52,...(reverse ? left : right)]);
    }
    return art;
  }
  function frontLift(id,t,other=false,travel=arrow) {
    const raise = id === "dumbbell-lateral-raise";
    const s = [200,raise?95:140];
    const hip = shift(s,0,raise?86:83);
    let art = raise ? "" : line([153,239],[247,239],10,steel)+line([200,240],[200,290],14,rubber)+path("M163 233V124Q163 113 174 113H226Q237 113 237 124V233Z",rubber);
    art += body(hip,s,true);
    for (const k of [-1,1]) {
      const a=(point,r,deg)=>polar(point,r,k>0 ? deg : 180-deg);
      const knee = [200+29*k,raise?232:224];
      const ankle = [200+34*k,279];
      art += leg(shift(hip,13*k,0),knee,ankle,k<0?"left":0);
      const shoulder = shift(s,30*k,0);
      if (raise) {
        const elbow = a(shoulder,49,81-81*t);
        const hand = a(elbow,50,89-81*t);
        art += arm(shoulder,elbow,hand,"bar")+travel([200+68*k,195,200+138*k,175,200+149*k,103]);
      } else {
        const elbow = a(shoulder,55,11-83*t);
        const hand = a(elbow,54,-90-8*t);
        const x=200+k*121;
        art += arm(shoulder,elbow,hand,"bar")+travel([x,109,x,65,x-k*34,35]);
      }
    }
    return art;
  }

  function kneelingPull(_,t,other=false,travel=arrow) {
    const hip=[179,216], shoulder=[170,127];
    const hand=[217-15*t,32+108*t];
    const elbow=joint(shoulder,hand,54,54,1);
    const pulley=[244,15];
    return line([302,15],[302,286],11,rubber)+line([302,15],pulley,10,rubber)+
      line(pulley,hand,2.2,trim)+dot(pulley,9,steel,trim,2)+dot(pulley,3,rubber)+
      line([81,290],[208,290],5,trim)+leg(hip,[179,279],[109,277],"left")+
      body(hip,shoulder)+arm(shoulder,elbow,hand)+dot(hand,8,steel,accent,3)+
      travel([264,45,267,105,247,155]);
  }

  function kickback(_,t,other=false,travel=arrow) {
    const hip=[152,165], shoulder=[240,143];
    const elbow=polar(shoulder,53,angle(shoulder,hip));
    const hand=polar(elbow,53,90+76*t);
    const support=[208,201];
    return leg(hip,[214,213],[209,279])+leg(hip,[140,224],[112,279])+
      arm(shoulder,joint(shoulder,support,50,48,-1),support,"empty")+
      body(hip,shoulder)+arm(shoulder,elbow,hand,"db")+travel([182,232,126,233,112,176]);
  }

  function sideArms(id,t,other=false,travel=arrow) {
    const straight=id==="straight-arm-pulldown";
    const hip=[173,182], s=straight?[200,99]:[174,91];
    let art=leg(shift(hip,-3,0),[156,230],[157,279])+leg(hip,[192,231],[189,279])+body(hip,s);
    let e,h,guide;
    if (straight) {
      e = polar(s,49,-24+114*t);
      h = polar(e,51,-14+114*t);
      guide=[316,72,312,195,216,211];
      art += station(347,35,h);
    } else if (id==="hammer-curl" || id==="standing-dumbbell-curl") {
      e=polar(s,51,86);
      h=polar(e,53,78-128*t);
      // The end plate faces the viewer for a palms-up curl. The hammer grip turns the dumbbell sideways.
      const grip = id==="hammer-curl" ? rotate(h,angle(e,h)-90,handle([0,0],"bar")) : handle(h,"db");
      return art+arm(s,e,h,"empty")+grip+travel([218,207,277,145,237,91]);
    } else {
      e=polar(s,50,80);
      h=polar(e,49,-12+91*t);
      art+=station(295,32,h);
      guide=[254,135,257,180,211,201];
    }
    return art+arm(s,e,h)+travel(guide);
  }

  function lowerBody(id,t,other=false,travel=arrow) {
    if (id==="lying-leg-curl") {
      const hip=[219,161], s=[305,175], knee=[151,178];
      const ankle=polar(knee,65,180+101*t);
      const roller=polar(knee,56,180+101*t);
      const hand=[335,231];
      return line([164,197],[213,181],13,steel)+line([213,181],[314,198],13,steel)+
        line([222,183],[222,288],12,rubber)+line([222,223],hand,9,steel)+line(knee,roller,7,steel)+
        body(hip,s)+leg(hip,knee,ankle,95+101*t)+dot(roller,12,steel,accent,3)+
        arm(s,[284,223],hand)+travel([60,175,55,92,133,85]);
    }
    if (id==="leg-press") {
      const hip=[128,218],s=[69,146];
      const pivot=[276,294];
      const plate=polar(pivot,174,-108+17*t);
      const ankle=shift(plate,-13,6);
      const knee=joint(hip,ankle,83,81,-1);
      return line([61,145],[127,240],17,steel)+line([123,237],[171,237],15,steel)+
        line([130,243],[130,288],10,rubber)+line(pivot,plate,11,rubber)+
        line(shift(plate,-19,-41),shift(plate,19,41),10,trim)+
        body(hip,s)+arm(s,[71,206],[117,239])+leg(hip,knee,ankle,-114)+travel([189,77,232,61,277,60]);
    }
    const calf=id==="single-leg-dumbbell-calf-raise";
    if (calf) {
      const toe=[213,288];
      const ankle=polar(toe,24,202+34*t);
      const h=shift(ankle,0,-108);
      const s=shift(h,0,-89);
      const hand=shift(s,-6,102);
      const hold=[274,129];
      return line([276,73],[276,288],10,rubber)+arm(s,joint(s,hold,54,54,1),hold,"empty")+
        body(h,s)+leg(h,shift(h,13,51),shift(h,-35,68),33)+
        leg(h,shift(h,3,56),ankle,34*t)+arm(s,shift(s,-10,52),hand,"db")+
        travel([175,286,175,272,175,254]);
    }
    const ankle=[214,279];
    // The shins move back as the hips hinge. The knee angle changes by just 6°.
    const knee=polar(ankle,57,-80-15*t);
    const hip=polar(knee,64,-101-21*t);
    const s=polar(hip,90,-88+62*t);
    const hand=polar(s,107,Math.acos((225+5*t-s[0])/107)*180/Math.PI);
    return body(hip,s)+leg(hip,knee,ankle)+arm(s,polar(s,53,angle(s,hand)),hand,"db")+
      travel([183,154,158,155,137,169])+travel([260,180,259,213,252,241]);
  }

  // The floor stays fixed in both the card illustrations and the guided view.
  const mat = line([41,216],[359,216],8,rubber)+line([41,213],[359,213],2,trim);
  function crunch(_,t,other=false,travel=arrow) {
    const hip=[202,194], waist=[176,194];
    const shoulder=polar(waist,64,180+32*t);
    const face=angle(waist,shoulder)+90;
    // The upper spine curls up. The pelvis and lower back stay on the mat.
    return mat+leg(hip,[244,138],[288,202])+limb(waist,hip,16,14,cloth)+
      limb(shift(hip,-9,0),hip,15,14,steel)+body(waist,shoulder,false,cloth,-3+9*t)+
      arm(shoulder,polar(shoulder,43,face+65),polar(shoulder,22,face+9),"empty")+
      travel([60,157,61,118,106,93]);
  }
  function heelTaps(_,t,other=false,travel=arrow) {
    const hip=[191,195], shoulder=[100,195];
    function bentLeg(x,amount) {
      const theta=50.6*amount;
      const knee=polar(x,72,-90+theta);
      const ankle=polar(knee,68,theta);
      return leg(x,knee,ankle,theta-90);
    }
    const far=bentLeg(shift(hip,8,-1),other?t:0);
    return mat+`<g opacity=".64">${far}</g>`+body(hip,shoulder,false,steel,-3)+bentLeg(hip,other?0:t)+
      arm(shoulder,[148,205],[198,206],"empty")+travel([290,105,338,124,332,184]);
  }
  function sidePlank(_,t,other=false,travel=arrow) {
    const knee=[277,192], hip=[214+t,190-26*t];
    const shoulder=polar(hip,90,218-13*t);
    const across=angle(hip,shoulder)+90;
    const low=polar(shoulder,28,across+180), high=polar(shoulder,28,across);
    const support=[122,205], hand=[79,205];
    const topHand=polar(high,99,across+91);
    return mat+arm(low,support,hand,"empty")+
      leg(polar(hip,9,across+180),shift(knee,0,10),[313,205],-8)+
      body(hip,shoulder,true)+leg(polar(hip,9,across),shift(knee,4,-7),[316,188],-8)+
      arm(high,joint(high,topHand,51,51,-1),topHand,"empty")+
      travel([231,120,231,104,231,83]);
  }

  const floorViews = { "crunch": crunch, "heel-taps": heelTaps, "knee-side-plank": sidePlank };
  function preview(id) {
    const draw = views[id];
    if (!draw) return "";
    const topView = id.includes("pec-deck");
    const t = topView ? (id==="pec-deck-fly" ? .35 : .92) :
      id==="dumbbell-lateral-raise" ? .85 : id==="lying-leg-curl" ? .82 : .76;
    const box = floorViews[id] ? "25 29 350 230" : topView ? "20 6 360 255" :
      id==="dumbbell-kickback" ? "55 62 278 242" : "10 0 380 305";
    return `<svg class="pose-preview" viewBox="${box}" aria-hidden="true">${draw(id,t)}</svg>`;
  }

  const views = {
    ...floorViews,
    "machine-chest-press": sidePress, "chest-supported-row": sidePress, "incline-dumbbell-press": sidePress,
    "pec-deck-fly": (_,t,other,travel) => fly(t,false,travel),
    "reverse-pec-deck": (_,t,other,travel) => fly(1-t,true,travel),
    "kneeling-cable-pulldown": kneelingPull, "seated-dumbbell-press": frontLift, "dumbbell-lateral-raise": frontLift,
    "straight-arm-pulldown": sideArms, "standing-dumbbell-curl": sideArms, "hammer-curl": sideArms,
    "cable-triceps-pushdown": sideArms, "dumbbell-kickback": kickback,
    "leg-press": lowerBody, "lying-leg-curl": lowerBody, "dumbbell-romanian-deadlift": lowerBody,
    "single-leg-dumbbell-calf-raise": lowerBody,
  };
  function diagram(id) {
    const front = id === "knee-side-plank" || views[id] === frontLift;
    const view = front ? "Спереди" : id.includes("pec-deck") ? "Сверху" : "Сбоку";
    return `<div class="stage model-stage">
      <svg aria-hidden="true" class="model" viewBox="0 0 400 300">
        ${id.includes("pec-deck") || floorViews[id] ? "" : line([50,290],[350,290],1.2,"#ffffff35")}
        <g class="pose"></g>
      </svg>
      <span class="phase-label"></span><span class="angle-label">${view}</span>
      <button class="round motion-control" type="button"></button>
      <input class="scrub" type="range" min="0" max="1000" value="0" aria-label="Положение в повторении">
    </div><div class="phase-text">${[1,2].map(() =>
      `<p><span></span></p>`).join("")}</div>`;
  }

  function mount(root, item, mode, icon, highlight) {
    const photo=photos[item.id];
    const isPhoto=mode==="photo" && Boolean(photo);
    root.innerHTML=isPhoto ? photoStage(photo,item,icon) : diagram(item.id);
    const find=selector=>root.querySelector(selector);
    if(isPhoto) {
      find(".photo-tip strong").textContent=item.cue;
      find(".photo-tip span").textContent=item.equipment;
      find("img").alt=item.imageAlt;
    }
    const control=find(".motion-control");
    if (isPhoto) highlight(-1);
    if(!control) return { destroy() {} };
    const dots=[...root.querySelectorAll(".glide")];
    const arrows=[...root.querySelectorAll(".photo-arrow")];
    const slider=find(".scrub");
    const pose=find(".pose");
    const label=find(".phase-label");
    const notes = [...root.querySelectorAll(".phase-text p")];
    notes.forEach((p,i)=>p.querySelector("span").textContent=item.technique[i+1][1]);
    const reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
    let playing=false, frame, last=0, elapsed=0, phase=0, lastPose, lastTravel, visible=true;
    const alternating=item.id==="heel-taps";
    const transitionMs=1600;
    const period=item.hold ? 15000+2*transitionMs : alternating ? 9600 : 4800;
    function paint() {
      const f=elapsed/period;
      const cycle=alternating ? (f*2)%1 : f;
      // Hold the side plank for 15 seconds between the lift and the controlled descent.
      const holdProgress=Math.min(1,elapsed/transitionMs,(period-elapsed)/transitionMs);
      const t=(1-Math.cos(Math.PI*(item.hold ? holdProgress : 2*cycle)))/2;
      const step = item.hold ? (elapsed<transitionMs ? 1 : 2) : (cycle<.5 ? 1 : 2);
      const descending=elapsed>=period-transitionMs;
      const travel = step===1 ? arrow : item.hold && !descending ? noArrow : reverseArrow;
      if (isPhoto) {
        if (step!==phase) {
          phase=step;
          arrows.forEach((el,i) => { el.innerHTML=travel(photo.paths[i],3.4); });
        }
        dots.forEach((marker,i) => {
          const [x,y,cx,cy,u,v]=photo.paths[i];
          const bezier=(a,c,b)=>(1-t)**2*a+2*t*(1-t)*c+t*t*b;
          marker.setAttribute("cx",bezier(x,cx,u));
          marker.setAttribute("cy",bezier(y,cy,v));
        });
        return;
      }
      if (lastPose!==t || lastTravel!==travel || alternating) {
        pose.innerHTML=views[item.id](item.id,t,alternating && f>=.5,travel);
        lastPose=t;
        lastTravel=travel;
      }
      const phaseName=item.hold && step===2
        ? (descending ? "Опускание" : "Держи · дыши")
        : item.technique[step][0];
      if (label.textContent!==phaseName) label.textContent=phaseName;
      if (step!==phase) {
        phase=step;
        highlight(step);
        notes.forEach((p,i)=>p.classList.toggle("active-phase",i===step-1));
      }
      slider.value=Math.round(f*1000);
      slider.style.setProperty("--progress", slider.value / 10 + "%");
      slider.setAttribute("aria-valuetext",`${label.textContent}, ${Math.round(f*100)} %`);
    }
    function tick(time) {
      if(!playing || !visible) return;
      if(!last) last=time;
      if(time-last >= 1000/40) {
        elapsed=(elapsed+Math.min(90,time-last))%period;
        last=time;
        paint();
      }
      frame=requestAnimationFrame(tick);
    }
    function play(on) {
      cancelAnimationFrame(frame);
      playing=on;
      last=0;
      control.innerHTML=icon(on?"pause":"play");
      control.setAttribute("aria-label",on?"Приостановить движение":"Показать движение");
      if(on && visible) frame=requestAnimationFrame(tick);
    }
    control.addEventListener("click",()=>play(!playing));
    slider?.addEventListener("input",()=>{
      play(false);
      elapsed=Number(slider.value)*period/1000;
      paint();
    });
    const onReduce=()=>play(!reduce.matches && !control.disabled);
    reduce.addEventListener("change",onReduce);
    const observer=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(playing) play(true);
    });
    observer.observe(find(".stage"));
    paint();
    play(!reduce.matches);
    return {
      // While an actual timed plank is running, keep the model in the supported pose.
      hold(fraction) {
        if (!item.hold || !slider) return;
        const timed = fraction !== null;
        control.disabled = slider.disabled = timed;
        if (timed) {
          if (playing) play(false);
          elapsed = transitionMs + fraction * (period - 2 * transitionMs - 1);
        } else {
          elapsed = period;
        }
        paint();
      },
      destroy() {
        playing=false;
        cancelAnimationFrame(frame);
        observer.disconnect();
        reduce.removeEventListener("change",onReduce);
      },
    };
  }
  const supports = id => Boolean(views[id] && (photos[id] || floorViews[id]));
  if (typeof window !== "undefined") window.MovementGuide = Object.freeze({ mount, preview, supports });
  else module.exports = { views, photos, preview, supports, reverseArrow };
})();
