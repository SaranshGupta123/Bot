(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))n(s);new MutationObserver(s=>{for(const r of s)if(r.type==="childList")for(const a of r.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&n(a)}).observe(document,{childList:!0,subtree:!0});function t(s){const r={};return s.integrity&&(r.integrity=s.integrity),s.referrerPolicy&&(r.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?r.credentials="include":s.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function n(s){if(s.ep)return;s.ep=!0;const r=t(s);fetch(s.href,r)}})();/**
 * @license
 * Copyright 2010-2024 Three.js Authors
 * SPDX-License-Identifier: MIT
 */const Oo="172",Lh=0,cl=1,Ih=2,na=0,Cc=1,Pc=2,Fn=3,ri=0,Yt=1,Pt=2,ni=0,ts=1,Gn=2,hl=3,dl=4,Dh=5,vi=100,Uh=101,Nh=102,Fh=103,Bh=104,Oh=200,kh=201,zh=202,Gh=203,Wa=204,Xa=205,Hh=206,Vh=207,Wh=208,Xh=209,qh=210,$h=211,Yh=212,Kh=213,Zh=214,qa=0,$a=1,Ya=2,ss=3,Ka=4,Za=5,ja=6,Ja=7,Yr=0,jh=1,Jh=2,ii=0,Qh=1,ed=2,td=3,Lc=4,nd=5,id=6,sd=7,Ic=300,rs=301,as=302,Qa=303,eo=304,Kr=306,Fs=1e3,yi=1001,to=1002,fn=1003,rd=1004,Rs=1005,Tn=1006,ia=1007,ti=1008,Hn=1009,Dc=1010,Uc=1011,Bs=1012,ko=1013,Si=1014,Bn=1015,ks=1016,zo=1017,Go=1018,os=1020,Nc=35902,Fc=1021,Bc=1022,yn=1023,Oc=1024,kc=1025,ns=1026,ls=1027,zc=1028,Ho=1029,Gc=1030,Vo=1031,Wo=1033,Ar=33776,Rr=33777,Cr=33778,Pr=33779,no=35840,io=35841,so=35842,ro=35843,ao=36196,oo=37492,lo=37496,co=37808,ho=37809,uo=37810,fo=37811,po=37812,mo=37813,go=37814,_o=37815,vo=37816,xo=37817,yo=37818,Mo=37819,So=37820,Eo=37821,Lr=36492,bo=36494,To=36495,Hc=36283,wo=36284,Ao=36285,Ro=36286,ad=3200,od=3201,Xo=0,ld=1,ei="",Ut="srgb",cs="srgb-linear",kr="linear",pt="srgb",Pi=7680,ul=519,cd=512,hd=513,dd=514,Vc=515,ud=516,fd=517,pd=518,md=519,Co=35044,fl="300 es",On=2e3,zr=2001;class us{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});const n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){if(this._listeners===void 0)return!1;const n=this._listeners;return n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){if(this._listeners===void 0)return;const s=this._listeners[e];if(s!==void 0){const r=s.indexOf(t);r!==-1&&s.splice(r,1)}}dispatchEvent(e){if(this._listeners===void 0)return;const n=this._listeners[e.type];if(n!==void 0){e.target=this;const s=n.slice(0);for(let r=0,a=s.length;r<a;r++)s[r].call(this,e);e.target=null}}}const Ht=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];let pl=1234567;const Ls=Math.PI/180,Os=180/Math.PI;function kn(){const i=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0;return(Ht[i&255]+Ht[i>>8&255]+Ht[i>>16&255]+Ht[i>>24&255]+"-"+Ht[e&255]+Ht[e>>8&255]+"-"+Ht[e>>16&15|64]+Ht[e>>24&255]+"-"+Ht[t&63|128]+Ht[t>>8&255]+"-"+Ht[t>>16&255]+Ht[t>>24&255]+Ht[n&255]+Ht[n>>8&255]+Ht[n>>16&255]+Ht[n>>24&255]).toLowerCase()}function Ke(i,e,t){return Math.max(e,Math.min(t,i))}function qo(i,e){return(i%e+e)%e}function gd(i,e,t,n,s){return n+(i-e)*(s-n)/(t-e)}function _d(i,e,t){return i!==e?(t-i)/(e-i):0}function Is(i,e,t){return(1-t)*i+t*e}function vd(i,e,t,n){return Is(i,e,1-Math.exp(-t*n))}function xd(i,e=1){return e-Math.abs(qo(i,e*2)-e)}function yd(i,e,t){return i<=e?0:i>=t?1:(i=(i-e)/(t-e),i*i*(3-2*i))}function Md(i,e,t){return i<=e?0:i>=t?1:(i=(i-e)/(t-e),i*i*i*(i*(i*6-15)+10))}function Sd(i,e){return i+Math.floor(Math.random()*(e-i+1))}function Ed(i,e){return i+Math.random()*(e-i)}function bd(i){return i*(.5-Math.random())}function Td(i){i!==void 0&&(pl=i);let e=pl+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function wd(i){return i*Ls}function Ad(i){return i*Os}function Rd(i){return(i&i-1)===0&&i!==0}function Cd(i){return Math.pow(2,Math.ceil(Math.log(i)/Math.LN2))}function Pd(i){return Math.pow(2,Math.floor(Math.log(i)/Math.LN2))}function Ld(i,e,t,n,s){const r=Math.cos,a=Math.sin,o=r(t/2),l=a(t/2),c=r((e+n)/2),h=a((e+n)/2),d=r((e-n)/2),f=a((e-n)/2),p=r((n-e)/2),g=a((n-e)/2);switch(s){case"XYX":i.set(o*h,l*d,l*f,o*c);break;case"YZY":i.set(l*f,o*h,l*d,o*c);break;case"ZXZ":i.set(l*d,l*f,o*h,o*c);break;case"XZX":i.set(o*h,l*g,l*p,o*c);break;case"YXY":i.set(l*p,o*h,l*g,o*c);break;case"ZYZ":i.set(l*g,l*p,o*h,o*c);break;default:console.warn("THREE.MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+s)}}function xn(i,e){switch(e.constructor){case Float32Array:return i;case Uint32Array:return i/4294967295;case Uint16Array:return i/65535;case Uint8Array:return i/255;case Int32Array:return Math.max(i/2147483647,-1);case Int16Array:return Math.max(i/32767,-1);case Int8Array:return Math.max(i/127,-1);default:throw new Error("Invalid component type.")}}function ft(i,e){switch(e.constructor){case Float32Array:return i;case Uint32Array:return Math.round(i*4294967295);case Uint16Array:return Math.round(i*65535);case Uint8Array:return Math.round(i*255);case Int32Array:return Math.round(i*2147483647);case Int16Array:return Math.round(i*32767);case Int8Array:return Math.round(i*127);default:throw new Error("Invalid component type.")}}const yt={DEG2RAD:Ls,RAD2DEG:Os,generateUUID:kn,clamp:Ke,euclideanModulo:qo,mapLinear:gd,inverseLerp:_d,lerp:Is,damp:vd,pingpong:xd,smoothstep:yd,smootherstep:Md,randInt:Sd,randFloat:Ed,randFloatSpread:bd,seededRandom:Td,degToRad:wd,radToDeg:Ad,isPowerOfTwo:Rd,ceilPowerOfTwo:Cd,floorPowerOfTwo:Pd,setQuaternionFromProperEuler:Ld,normalize:ft,denormalize:xn};class Oe{constructor(e=0,t=0){Oe.prototype.isVector2=!0,this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){const t=this.x,n=this.y,s=e.elements;return this.x=s[0]*t+s[3]*n+s[6],this.y=s[1]*t+s[4]*n+s[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=Ke(this.x,e.x,t.x),this.y=Ke(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=Ke(this.x,e,t),this.y=Ke(this.y,e,t),this}clampLength(e,t){const n=this.length();return this.divideScalar(n||1).multiplyScalar(Ke(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){const t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;const n=this.dot(e)/t;return Math.acos(Ke(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){const t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){const n=Math.cos(t),s=Math.sin(t),r=this.x-e.x,a=this.y-e.y;return this.x=r*n-a*s+e.x,this.y=r*s+a*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}}class Ge{constructor(e,t,n,s,r,a,o,l,c){Ge.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,s,r,a,o,l,c)}set(e,t,n,s,r,a,o,l,c){const h=this.elements;return h[0]=e,h[1]=s,h[2]=o,h[3]=t,h[4]=r,h[5]=l,h[6]=n,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){const t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){const t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){const n=e.elements,s=t.elements,r=this.elements,a=n[0],o=n[3],l=n[6],c=n[1],h=n[4],d=n[7],f=n[2],p=n[5],g=n[8],_=s[0],m=s[3],u=s[6],b=s[1],T=s[4],y=s[7],I=s[2],R=s[5],P=s[8];return r[0]=a*_+o*b+l*I,r[3]=a*m+o*T+l*R,r[6]=a*u+o*y+l*P,r[1]=c*_+h*b+d*I,r[4]=c*m+h*T+d*R,r[7]=c*u+h*y+d*P,r[2]=f*_+p*b+g*I,r[5]=f*m+p*T+g*R,r[8]=f*u+p*y+g*P,this}multiplyScalar(e){const t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){const e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8];return t*a*h-t*o*c-n*r*h+n*o*l+s*r*c-s*a*l}invert(){const e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],d=h*a-o*c,f=o*l-h*r,p=c*r-a*l,g=t*d+n*f+s*p;if(g===0)return this.set(0,0,0,0,0,0,0,0,0);const _=1/g;return e[0]=d*_,e[1]=(s*c-h*n)*_,e[2]=(o*n-s*a)*_,e[3]=f*_,e[4]=(h*t-s*l)*_,e[5]=(s*r-o*t)*_,e[6]=p*_,e[7]=(n*l-c*t)*_,e[8]=(a*t-n*r)*_,this}transpose(){let e;const t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){const t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,s,r,a,o){const l=Math.cos(r),c=Math.sin(r);return this.set(n*l,n*c,-n*(l*a+c*o)+a+e,-s*c,s*l,-s*(-c*a+l*o)+o+t,0,0,1),this}scale(e,t){return this.premultiply(sa.makeScale(e,t)),this}rotate(e){return this.premultiply(sa.makeRotation(-e)),this}translate(e,t){return this.premultiply(sa.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){const t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){const t=this.elements,n=e.elements;for(let s=0;s<9;s++)if(t[s]!==n[s])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){const n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}}const sa=new Ge;function Wc(i){for(let e=i.length-1;e>=0;--e)if(i[e]>=65535)return!0;return!1}function Gr(i){return document.createElementNS("http://www.w3.org/1999/xhtml",i)}function Id(){const i=Gr("canvas");return i.style.display="block",i}const ml={};function ji(i){i in ml||(ml[i]=!0,console.warn(i))}function Dd(i,e,t){return new Promise(function(n,s){function r(){switch(i.clientWaitSync(e,i.SYNC_FLUSH_COMMANDS_BIT,0)){case i.WAIT_FAILED:s();break;case i.TIMEOUT_EXPIRED:setTimeout(r,t);break;default:n()}}setTimeout(r,t)})}function Ud(i){const e=i.elements;e[2]=.5*e[2]+.5*e[3],e[6]=.5*e[6]+.5*e[7],e[10]=.5*e[10]+.5*e[11],e[14]=.5*e[14]+.5*e[15]}function Nd(i){const e=i.elements;e[11]===-1?(e[10]=-e[10]-1,e[14]=-e[14]):(e[10]=-e[10],e[14]=-e[14]+1)}const gl=new Ge().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),_l=new Ge().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Fd(){const i={enabled:!0,workingColorSpace:cs,spaces:{},convert:function(s,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===pt&&(s.r=zn(s.r),s.g=zn(s.g),s.b=zn(s.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(s.applyMatrix3(this.spaces[r].toXYZ),s.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===pt&&(s.r=is(s.r),s.g=is(s.g),s.b=is(s.b))),s},fromWorkingColorSpace:function(s,r){return this.convert(s,this.workingColorSpace,r)},toWorkingColorSpace:function(s,r){return this.convert(s,r,this.workingColorSpace)},getPrimaries:function(s){return this.spaces[s].primaries},getTransfer:function(s){return s===ei?kr:this.spaces[s].transfer},getLuminanceCoefficients:function(s,r=this.workingColorSpace){return s.fromArray(this.spaces[r].luminanceCoefficients)},define:function(s){Object.assign(this.spaces,s)},_getMatrix:function(s,r,a){return s.copy(this.spaces[r].toXYZ).multiply(this.spaces[a].fromXYZ)},_getDrawingBufferColorSpace:function(s){return this.spaces[s].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(s=this.workingColorSpace){return this.spaces[s].workingColorSpaceConfig.unpackColorSpace}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],n=[.3127,.329];return i.define({[cs]:{primaries:e,whitePoint:n,transfer:kr,toXYZ:gl,fromXYZ:_l,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:Ut},outputColorSpaceConfig:{drawingBufferColorSpace:Ut}},[Ut]:{primaries:e,whitePoint:n,transfer:pt,toXYZ:gl,fromXYZ:_l,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:Ut}}}),i}const at=Fd();function zn(i){return i<.04045?i*.0773993808:Math.pow(i*.9478672986+.0521327014,2.4)}function is(i){return i<.0031308?i*12.92:1.055*Math.pow(i,.41666)-.055}let Li;class Bd{static getDataURL(e){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let t;if(e instanceof HTMLCanvasElement)t=e;else{Li===void 0&&(Li=Gr("canvas")),Li.width=e.width,Li.height=e.height;const n=Li.getContext("2d");e instanceof ImageData?n.putImageData(e,0,0):n.drawImage(e,0,0,e.width,e.height),t=Li}return t.width>2048||t.height>2048?(console.warn("THREE.ImageUtils.getDataURL: Image converted to jpg for performance reasons",e),t.toDataURL("image/jpeg",.6)):t.toDataURL("image/png")}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){const t=Gr("canvas");t.width=e.width,t.height=e.height;const n=t.getContext("2d");n.drawImage(e,0,0,e.width,e.height);const s=n.getImageData(0,0,e.width,e.height),r=s.data;for(let a=0;a<r.length;a++)r[a]=zn(r[a]/255)*255;return n.putImageData(s,0,0),t}else if(e.data){const t=e.data.slice(0);for(let n=0;n<t.length;n++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[n]=Math.floor(zn(t[n]/255)*255):t[n]=zn(t[n]);return{data:t,width:e.width,height:e.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}}let Od=0;class Xc{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:Od++}),this.uuid=kn(),this.data=e,this.dataReady=!0,this.version=0}set needsUpdate(e){e===!0&&this.version++}toJSON(e){const t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];const n={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let a=0,o=s.length;a<o;a++)s[a].isDataTexture?r.push(ra(s[a].image)):r.push(ra(s[a]))}else r=ra(s);n.url=r}return t||(e.images[this.uuid]=n),n}}function ra(i){return typeof HTMLImageElement<"u"&&i instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&i instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&i instanceof ImageBitmap?Bd.getDataURL(i):i.data?{data:Array.from(i.data),width:i.width,height:i.height,type:i.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}let kd=0;class Kt extends us{constructor(e=Kt.DEFAULT_IMAGE,t=Kt.DEFAULT_MAPPING,n=yi,s=yi,r=Tn,a=ti,o=yn,l=Hn,c=Kt.DEFAULT_ANISOTROPY,h=ei){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:kd++}),this.uuid=kn(),this.name="",this.source=new Xc(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=n,this.wrapT=s,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new Oe(0,0),this.repeat=new Oe(1,1),this.center=new Oe(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ge,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.pmremVersion=0}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}toJSON(e){const t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];const n={metadata:{version:4.6,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==Ic)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Fs:e.x=e.x-Math.floor(e.x);break;case yi:e.x=e.x<0?0:1;break;case to:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Fs:e.y=e.y-Math.floor(e.y);break;case yi:e.y=e.y<0?0:1;break;case to:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}}Kt.DEFAULT_IMAGE=null;Kt.DEFAULT_MAPPING=Ic;Kt.DEFAULT_ANISOTROPY=1;class mt{constructor(e=0,t=0,n=0,s=1){mt.prototype.isVector4=!0,this.x=e,this.y=t,this.z=n,this.w=s}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,s){return this.x=e,this.y=t,this.z=n,this.w=s,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){const t=this.x,n=this.y,s=this.z,r=this.w,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*s+a[12]*r,this.y=a[1]*t+a[5]*n+a[9]*s+a[13]*r,this.z=a[2]*t+a[6]*n+a[10]*s+a[14]*r,this.w=a[3]*t+a[7]*n+a[11]*s+a[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);const t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,s,r;const l=e.elements,c=l[0],h=l[4],d=l[8],f=l[1],p=l[5],g=l[9],_=l[2],m=l[6],u=l[10];if(Math.abs(h-f)<.01&&Math.abs(d-_)<.01&&Math.abs(g-m)<.01){if(Math.abs(h+f)<.1&&Math.abs(d+_)<.1&&Math.abs(g+m)<.1&&Math.abs(c+p+u-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;const T=(c+1)/2,y=(p+1)/2,I=(u+1)/2,R=(h+f)/4,P=(d+_)/4,C=(g+m)/4;return T>y&&T>I?T<.01?(n=0,s=.707106781,r=.707106781):(n=Math.sqrt(T),s=R/n,r=P/n):y>I?y<.01?(n=.707106781,s=0,r=.707106781):(s=Math.sqrt(y),n=R/s,r=C/s):I<.01?(n=.707106781,s=.707106781,r=0):(r=Math.sqrt(I),n=P/r,s=C/r),this.set(n,s,r,t),this}let b=Math.sqrt((m-g)*(m-g)+(d-_)*(d-_)+(f-h)*(f-h));return Math.abs(b)<.001&&(b=1),this.x=(m-g)/b,this.y=(d-_)/b,this.z=(f-h)/b,this.w=Math.acos((c+p+u-1)/2),this}setFromMatrixPosition(e){const t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=Ke(this.x,e.x,t.x),this.y=Ke(this.y,e.y,t.y),this.z=Ke(this.z,e.z,t.z),this.w=Ke(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=Ke(this.x,e,t),this.y=Ke(this.y,e,t),this.z=Ke(this.z,e,t),this.w=Ke(this.w,e,t),this}clampLength(e,t){const n=this.length();return this.divideScalar(n||1).multiplyScalar(Ke(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}}class zd extends us{constructor(e=1,t=1,n={}){super(),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=1,this.scissor=new mt(0,0,e,t),this.scissorTest=!1,this.viewport=new mt(0,0,e,t);const s={width:e,height:t,depth:1};n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Tn,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1},n);const r=new Kt(s,n.mapping,n.wrapS,n.wrapT,n.magFilter,n.minFilter,n.format,n.type,n.anisotropy,n.colorSpace);r.flipY=!1,r.generateMipmaps=n.generateMipmaps,r.internalFormat=n.internalFormat,this.textures=[];const a=n.count;for(let o=0;o<a;o++)this.textures[o]=r.clone(),this.textures[o].isRenderTargetTexture=!0,this.textures[o].renderTarget=this;this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),e!==null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let s=0,r=this.textures.length;s<r;s++)this.textures[s].image.width=e,this.textures[s].image.height=t,this.textures[s].image.depth=n;this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let n=0,s=e.textures.length;n<s;n++)this.textures[n]=e.textures[n].clone(),this.textures[n].isRenderTargetTexture=!0,this.textures[n].renderTarget=this;const t=Object.assign({},e.texture.image);return this.texture.source=new Xc(t),this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}}class Ei extends zd{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}}class qc extends Kt{constructor(e=null,t=1,n=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:n,depth:s},this.magFilter=fn,this.minFilter=fn,this.wrapR=yi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}}class Gd extends Kt{constructor(e=null,t=1,n=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:n,depth:s},this.magFilter=fn,this.minFilter=fn,this.wrapR=yi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}class zs{constructor(e=0,t=0,n=0,s=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=s}static slerpFlat(e,t,n,s,r,a,o){let l=n[s+0],c=n[s+1],h=n[s+2],d=n[s+3];const f=r[a+0],p=r[a+1],g=r[a+2],_=r[a+3];if(o===0){e[t+0]=l,e[t+1]=c,e[t+2]=h,e[t+3]=d;return}if(o===1){e[t+0]=f,e[t+1]=p,e[t+2]=g,e[t+3]=_;return}if(d!==_||l!==f||c!==p||h!==g){let m=1-o;const u=l*f+c*p+h*g+d*_,b=u>=0?1:-1,T=1-u*u;if(T>Number.EPSILON){const I=Math.sqrt(T),R=Math.atan2(I,u*b);m=Math.sin(m*R)/I,o=Math.sin(o*R)/I}const y=o*b;if(l=l*m+f*y,c=c*m+p*y,h=h*m+g*y,d=d*m+_*y,m===1-o){const I=1/Math.sqrt(l*l+c*c+h*h+d*d);l*=I,c*=I,h*=I,d*=I}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=d}static multiplyQuaternionsFlat(e,t,n,s,r,a){const o=n[s],l=n[s+1],c=n[s+2],h=n[s+3],d=r[a],f=r[a+1],p=r[a+2],g=r[a+3];return e[t]=o*g+h*d+l*p-c*f,e[t+1]=l*g+h*f+c*d-o*p,e[t+2]=c*g+h*p+o*f-l*d,e[t+3]=h*g-o*d-l*f-c*p,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,s){return this._x=e,this._y=t,this._z=n,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){const n=e._x,s=e._y,r=e._z,a=e._order,o=Math.cos,l=Math.sin,c=o(n/2),h=o(s/2),d=o(r/2),f=l(n/2),p=l(s/2),g=l(r/2);switch(a){case"XYZ":this._x=f*h*d+c*p*g,this._y=c*p*d-f*h*g,this._z=c*h*g+f*p*d,this._w=c*h*d-f*p*g;break;case"YXZ":this._x=f*h*d+c*p*g,this._y=c*p*d-f*h*g,this._z=c*h*g-f*p*d,this._w=c*h*d+f*p*g;break;case"ZXY":this._x=f*h*d-c*p*g,this._y=c*p*d+f*h*g,this._z=c*h*g+f*p*d,this._w=c*h*d-f*p*g;break;case"ZYX":this._x=f*h*d-c*p*g,this._y=c*p*d+f*h*g,this._z=c*h*g-f*p*d,this._w=c*h*d+f*p*g;break;case"YZX":this._x=f*h*d+c*p*g,this._y=c*p*d+f*h*g,this._z=c*h*g-f*p*d,this._w=c*h*d-f*p*g;break;case"XZY":this._x=f*h*d-c*p*g,this._y=c*p*d-f*h*g,this._z=c*h*g+f*p*d,this._w=c*h*d+f*p*g;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){const n=t/2,s=Math.sin(n);return this._x=e.x*s,this._y=e.y*s,this._z=e.z*s,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){const t=e.elements,n=t[0],s=t[4],r=t[8],a=t[1],o=t[5],l=t[9],c=t[2],h=t[6],d=t[10],f=n+o+d;if(f>0){const p=.5/Math.sqrt(f+1);this._w=.25/p,this._x=(h-l)*p,this._y=(r-c)*p,this._z=(a-s)*p}else if(n>o&&n>d){const p=2*Math.sqrt(1+n-o-d);this._w=(h-l)/p,this._x=.25*p,this._y=(s+a)/p,this._z=(r+c)/p}else if(o>d){const p=2*Math.sqrt(1+o-n-d);this._w=(r-c)/p,this._x=(s+a)/p,this._y=.25*p,this._z=(l+h)/p}else{const p=2*Math.sqrt(1+d-n-o);this._w=(a-s)/p,this._x=(r+c)/p,this._y=(l+h)/p,this._z=.25*p}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<Number.EPSILON?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(Ke(this.dot(e),-1,1)))}rotateTowards(e,t){const n=this.angleTo(e);if(n===0)return this;const s=Math.min(1,t/n);return this.slerp(e,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){const n=e._x,s=e._y,r=e._z,a=e._w,o=t._x,l=t._y,c=t._z,h=t._w;return this._x=n*h+a*o+s*c-r*l,this._y=s*h+a*l+r*o-n*c,this._z=r*h+a*c+n*l-s*o,this._w=a*h-n*o-s*l-r*c,this._onChangeCallback(),this}slerp(e,t){if(t===0)return this;if(t===1)return this.copy(e);const n=this._x,s=this._y,r=this._z,a=this._w;let o=a*e._w+n*e._x+s*e._y+r*e._z;if(o<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,o=-o):this.copy(e),o>=1)return this._w=a,this._x=n,this._y=s,this._z=r,this;const l=1-o*o;if(l<=Number.EPSILON){const p=1-t;return this._w=p*a+t*this._w,this._x=p*n+t*this._x,this._y=p*s+t*this._y,this._z=p*r+t*this._z,this.normalize(),this}const c=Math.sqrt(l),h=Math.atan2(c,o),d=Math.sin((1-t)*h)/c,f=Math.sin(t*h)/c;return this._w=a*d+this._w*f,this._x=n*d+this._x*f,this._y=s*d+this._y*f,this._z=r*d+this._z*f,this._onChangeCallback(),this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){const e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),s=Math.sqrt(1-n),r=Math.sqrt(n);return this.set(s*Math.sin(e),s*Math.cos(e),r*Math.sin(t),r*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}}class A{constructor(e=0,t=0,n=0){A.prototype.isVector3=!0,this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(vl.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(vl.setFromAxisAngle(e,t))}applyMatrix3(e){const t=this.x,n=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6]*s,this.y=r[1]*t+r[4]*n+r[7]*s,this.z=r[2]*t+r[5]*n+r[8]*s,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){const t=this.x,n=this.y,s=this.z,r=e.elements,a=1/(r[3]*t+r[7]*n+r[11]*s+r[15]);return this.x=(r[0]*t+r[4]*n+r[8]*s+r[12])*a,this.y=(r[1]*t+r[5]*n+r[9]*s+r[13])*a,this.z=(r[2]*t+r[6]*n+r[10]*s+r[14])*a,this}applyQuaternion(e){const t=this.x,n=this.y,s=this.z,r=e.x,a=e.y,o=e.z,l=e.w,c=2*(a*s-o*n),h=2*(o*t-r*s),d=2*(r*n-a*t);return this.x=t+l*c+a*d-o*h,this.y=n+l*h+o*c-r*d,this.z=s+l*d+r*h-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){const t=this.x,n=this.y,s=this.z,r=e.elements;return this.x=r[0]*t+r[4]*n+r[8]*s,this.y=r[1]*t+r[5]*n+r[9]*s,this.z=r[2]*t+r[6]*n+r[10]*s,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=Ke(this.x,e.x,t.x),this.y=Ke(this.y,e.y,t.y),this.z=Ke(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=Ke(this.x,e,t),this.y=Ke(this.y,e,t),this.z=Ke(this.z,e,t),this}clampLength(e,t){const n=this.length();return this.divideScalar(n||1).multiplyScalar(Ke(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){const n=e.x,s=e.y,r=e.z,a=t.x,o=t.y,l=t.z;return this.x=s*l-r*o,this.y=r*a-n*l,this.z=n*o-s*a,this}projectOnVector(e){const t=e.lengthSq();if(t===0)return this.set(0,0,0);const n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return aa.copy(this).projectOnVector(e),this.sub(aa)}reflect(e){return this.sub(aa.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){const t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;const n=this.dot(e)/t;return Math.acos(Ke(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){const t=this.x-e.x,n=this.y-e.y,s=this.z-e.z;return t*t+n*n+s*s}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){const s=Math.sin(t)*e;return this.x=s*Math.sin(n),this.y=Math.cos(t)*e,this.z=s*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){const t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){const t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),s=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=s,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){const e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}}const aa=new A,vl=new zs;class Gs{constructor(e=new A(1/0,1/0,1/0),t=new A(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(gn.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(gn.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){const n=gn.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);const n=e.geometry;if(n!==void 0){const r=n.getAttribute("position");if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0)for(let a=0,o=r.count;a<o;a++)e.isMesh===!0?e.getVertexPosition(a,gn):gn.fromBufferAttribute(r,a),gn.applyMatrix4(e.matrixWorld),this.expandByPoint(gn);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),qs.copy(e.boundingBox)):(n.boundingBox===null&&n.computeBoundingBox(),qs.copy(n.boundingBox)),qs.applyMatrix4(e.matrixWorld),this.union(qs)}const s=e.children;for(let r=0,a=s.length;r<a;r++)this.expandByObject(s[r],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,gn),gn.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(gs),$s.subVectors(this.max,gs),Ii.subVectors(e.a,gs),Di.subVectors(e.b,gs),Ui.subVectors(e.c,gs),$n.subVectors(Di,Ii),Yn.subVectors(Ui,Di),ci.subVectors(Ii,Ui);let t=[0,-$n.z,$n.y,0,-Yn.z,Yn.y,0,-ci.z,ci.y,$n.z,0,-$n.x,Yn.z,0,-Yn.x,ci.z,0,-ci.x,-$n.y,$n.x,0,-Yn.y,Yn.x,0,-ci.y,ci.x,0];return!oa(t,Ii,Di,Ui,$s)||(t=[1,0,0,0,1,0,0,0,1],!oa(t,Ii,Di,Ui,$s))?!1:(Ys.crossVectors($n,Yn),t=[Ys.x,Ys.y,Ys.z],oa(t,Ii,Di,Ui,$s))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,gn).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(gn).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(Cn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),Cn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),Cn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),Cn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),Cn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),Cn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),Cn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),Cn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(Cn),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}}const Cn=[new A,new A,new A,new A,new A,new A,new A,new A],gn=new A,qs=new Gs,Ii=new A,Di=new A,Ui=new A,$n=new A,Yn=new A,ci=new A,gs=new A,$s=new A,Ys=new A,hi=new A;function oa(i,e,t,n,s){for(let r=0,a=i.length-3;r<=a;r+=3){hi.fromArray(i,r);const o=s.x*Math.abs(hi.x)+s.y*Math.abs(hi.y)+s.z*Math.abs(hi.z),l=e.dot(hi),c=t.dot(hi),h=n.dot(hi);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}const Hd=new Gs,_s=new A,la=new A;class Hs{constructor(e=new A,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){const n=this.center;t!==void 0?n.copy(t):Hd.setFromPoints(e).getCenter(n);let s=0;for(let r=0,a=e.length;r<a;r++)s=Math.max(s,n.distanceToSquared(e[r]));return this.radius=Math.sqrt(s),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){const t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){const n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;_s.subVectors(e,this.center);const t=_s.lengthSq();if(t>this.radius*this.radius){const n=Math.sqrt(t),s=(n-this.radius)*.5;this.center.addScaledVector(_s,s/n),this.radius+=s}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(la.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(_s.copy(e.center).add(la)),this.expandByPoint(_s.copy(e.center).sub(la))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}}const Pn=new A,ca=new A,Ks=new A,Kn=new A,ha=new A,Zs=new A,da=new A;class Zr{constructor(e=new A,t=new A(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,Pn)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);const n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){const t=Pn.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(Pn.copy(this.origin).addScaledVector(this.direction,t),Pn.distanceToSquared(e))}distanceSqToSegment(e,t,n,s){ca.copy(e).add(t).multiplyScalar(.5),Ks.copy(t).sub(e).normalize(),Kn.copy(this.origin).sub(ca);const r=e.distanceTo(t)*.5,a=-this.direction.dot(Ks),o=Kn.dot(this.direction),l=-Kn.dot(Ks),c=Kn.lengthSq(),h=Math.abs(1-a*a);let d,f,p,g;if(h>0)if(d=a*l-o,f=a*o-l,g=r*h,d>=0)if(f>=-g)if(f<=g){const _=1/h;d*=_,f*=_,p=d*(d+a*f+2*o)+f*(a*d+f+2*l)+c}else f=r,d=Math.max(0,-(a*f+o)),p=-d*d+f*(f+2*l)+c;else f=-r,d=Math.max(0,-(a*f+o)),p=-d*d+f*(f+2*l)+c;else f<=-g?(d=Math.max(0,-(-a*r+o)),f=d>0?-r:Math.min(Math.max(-r,-l),r),p=-d*d+f*(f+2*l)+c):f<=g?(d=0,f=Math.min(Math.max(-r,-l),r),p=f*(f+2*l)+c):(d=Math.max(0,-(a*r+o)),f=d>0?r:Math.min(Math.max(-r,-l),r),p=-d*d+f*(f+2*l)+c);else f=a>0?-r:r,d=Math.max(0,-(a*f+o)),p=-d*d+f*(f+2*l)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,d),s&&s.copy(ca).addScaledVector(Ks,f),p}intersectSphere(e,t){Pn.subVectors(e.center,this.origin);const n=Pn.dot(this.direction),s=Pn.dot(Pn)-n*n,r=e.radius*e.radius;if(s>r)return null;const a=Math.sqrt(r-s),o=n-a,l=n+a;return l<0?null:o<0?this.at(l,t):this.at(o,t)}intersectsSphere(e){return this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){const t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;const n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){const n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){const t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,s,r,a,o,l;const c=1/this.direction.x,h=1/this.direction.y,d=1/this.direction.z,f=this.origin;return c>=0?(n=(e.min.x-f.x)*c,s=(e.max.x-f.x)*c):(n=(e.max.x-f.x)*c,s=(e.min.x-f.x)*c),h>=0?(r=(e.min.y-f.y)*h,a=(e.max.y-f.y)*h):(r=(e.max.y-f.y)*h,a=(e.min.y-f.y)*h),n>a||r>s||((r>n||isNaN(n))&&(n=r),(a<s||isNaN(s))&&(s=a),d>=0?(o=(e.min.z-f.z)*d,l=(e.max.z-f.z)*d):(o=(e.max.z-f.z)*d,l=(e.min.z-f.z)*d),n>l||o>s)||((o>n||n!==n)&&(n=o),(l<s||s!==s)&&(s=l),s<0)?null:this.at(n>=0?n:s,t)}intersectsBox(e){return this.intersectBox(e,Pn)!==null}intersectTriangle(e,t,n,s,r){ha.subVectors(t,e),Zs.subVectors(n,e),da.crossVectors(ha,Zs);let a=this.direction.dot(da),o;if(a>0){if(s)return null;o=1}else if(a<0)o=-1,a=-a;else return null;Kn.subVectors(this.origin,e);const l=o*this.direction.dot(Zs.crossVectors(Kn,Zs));if(l<0)return null;const c=o*this.direction.dot(ha.cross(Kn));if(c<0||l+c>a)return null;const h=-o*Kn.dot(da);return h<0?null:this.at(h/a,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}}class vt{constructor(e,t,n,s,r,a,o,l,c,h,d,f,p,g,_,m){vt.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,s,r,a,o,l,c,h,d,f,p,g,_,m)}set(e,t,n,s,r,a,o,l,c,h,d,f,p,g,_,m){const u=this.elements;return u[0]=e,u[4]=t,u[8]=n,u[12]=s,u[1]=r,u[5]=a,u[9]=o,u[13]=l,u[2]=c,u[6]=h,u[10]=d,u[14]=f,u[3]=p,u[7]=g,u[11]=_,u[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new vt().fromArray(this.elements)}copy(e){const t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){const t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){const t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){const t=this.elements,n=e.elements,s=1/Ni.setFromMatrixColumn(e,0).length(),r=1/Ni.setFromMatrixColumn(e,1).length(),a=1/Ni.setFromMatrixColumn(e,2).length();return t[0]=n[0]*s,t[1]=n[1]*s,t[2]=n[2]*s,t[3]=0,t[4]=n[4]*r,t[5]=n[5]*r,t[6]=n[6]*r,t[7]=0,t[8]=n[8]*a,t[9]=n[9]*a,t[10]=n[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){const t=this.elements,n=e.x,s=e.y,r=e.z,a=Math.cos(n),o=Math.sin(n),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),d=Math.sin(r);if(e.order==="XYZ"){const f=a*h,p=a*d,g=o*h,_=o*d;t[0]=l*h,t[4]=-l*d,t[8]=c,t[1]=p+g*c,t[5]=f-_*c,t[9]=-o*l,t[2]=_-f*c,t[6]=g+p*c,t[10]=a*l}else if(e.order==="YXZ"){const f=l*h,p=l*d,g=c*h,_=c*d;t[0]=f+_*o,t[4]=g*o-p,t[8]=a*c,t[1]=a*d,t[5]=a*h,t[9]=-o,t[2]=p*o-g,t[6]=_+f*o,t[10]=a*l}else if(e.order==="ZXY"){const f=l*h,p=l*d,g=c*h,_=c*d;t[0]=f-_*o,t[4]=-a*d,t[8]=g+p*o,t[1]=p+g*o,t[5]=a*h,t[9]=_-f*o,t[2]=-a*c,t[6]=o,t[10]=a*l}else if(e.order==="ZYX"){const f=a*h,p=a*d,g=o*h,_=o*d;t[0]=l*h,t[4]=g*c-p,t[8]=f*c+_,t[1]=l*d,t[5]=_*c+f,t[9]=p*c-g,t[2]=-c,t[6]=o*l,t[10]=a*l}else if(e.order==="YZX"){const f=a*l,p=a*c,g=o*l,_=o*c;t[0]=l*h,t[4]=_-f*d,t[8]=g*d+p,t[1]=d,t[5]=a*h,t[9]=-o*h,t[2]=-c*h,t[6]=p*d+g,t[10]=f-_*d}else if(e.order==="XZY"){const f=a*l,p=a*c,g=o*l,_=o*c;t[0]=l*h,t[4]=-d,t[8]=c*h,t[1]=f*d+_,t[5]=a*h,t[9]=p*d-g,t[2]=g*d-p,t[6]=o*h,t[10]=_*d+f}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(Vd,e,Wd)}lookAt(e,t,n){const s=this.elements;return Qt.subVectors(e,t),Qt.lengthSq()===0&&(Qt.z=1),Qt.normalize(),Zn.crossVectors(n,Qt),Zn.lengthSq()===0&&(Math.abs(n.z)===1?Qt.x+=1e-4:Qt.z+=1e-4,Qt.normalize(),Zn.crossVectors(n,Qt)),Zn.normalize(),js.crossVectors(Qt,Zn),s[0]=Zn.x,s[4]=js.x,s[8]=Qt.x,s[1]=Zn.y,s[5]=js.y,s[9]=Qt.y,s[2]=Zn.z,s[6]=js.z,s[10]=Qt.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){const n=e.elements,s=t.elements,r=this.elements,a=n[0],o=n[4],l=n[8],c=n[12],h=n[1],d=n[5],f=n[9],p=n[13],g=n[2],_=n[6],m=n[10],u=n[14],b=n[3],T=n[7],y=n[11],I=n[15],R=s[0],P=s[4],C=s[8],M=s[12],v=s[1],D=s[5],V=s[9],z=s[13],J=s[2],X=s[6],j=s[10],ie=s[14],$=s[3],le=s[7],U=s[11],Y=s[15];return r[0]=a*R+o*v+l*J+c*$,r[4]=a*P+o*D+l*X+c*le,r[8]=a*C+o*V+l*j+c*U,r[12]=a*M+o*z+l*ie+c*Y,r[1]=h*R+d*v+f*J+p*$,r[5]=h*P+d*D+f*X+p*le,r[9]=h*C+d*V+f*j+p*U,r[13]=h*M+d*z+f*ie+p*Y,r[2]=g*R+_*v+m*J+u*$,r[6]=g*P+_*D+m*X+u*le,r[10]=g*C+_*V+m*j+u*U,r[14]=g*M+_*z+m*ie+u*Y,r[3]=b*R+T*v+y*J+I*$,r[7]=b*P+T*D+y*X+I*le,r[11]=b*C+T*V+y*j+I*U,r[15]=b*M+T*z+y*ie+I*Y,this}multiplyScalar(e){const t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){const e=this.elements,t=e[0],n=e[4],s=e[8],r=e[12],a=e[1],o=e[5],l=e[9],c=e[13],h=e[2],d=e[6],f=e[10],p=e[14],g=e[3],_=e[7],m=e[11],u=e[15];return g*(+r*l*d-s*c*d-r*o*f+n*c*f+s*o*p-n*l*p)+_*(+t*l*p-t*c*f+r*a*f-s*a*p+s*c*h-r*l*h)+m*(+t*c*d-t*o*p-r*a*d+n*a*p+r*o*h-n*c*h)+u*(-s*o*h-t*l*d+t*o*f+s*a*d-n*a*f+n*l*h)}transpose(){const e=this.elements;let t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){const s=this.elements;return e.isVector3?(s[12]=e.x,s[13]=e.y,s[14]=e.z):(s[12]=e,s[13]=t,s[14]=n),this}invert(){const e=this.elements,t=e[0],n=e[1],s=e[2],r=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],d=e[9],f=e[10],p=e[11],g=e[12],_=e[13],m=e[14],u=e[15],b=d*m*c-_*f*c+_*l*p-o*m*p-d*l*u+o*f*u,T=g*f*c-h*m*c-g*l*p+a*m*p+h*l*u-a*f*u,y=h*_*c-g*d*c+g*o*p-a*_*p-h*o*u+a*d*u,I=g*d*l-h*_*l-g*o*f+a*_*f+h*o*m-a*d*m,R=t*b+n*T+s*y+r*I;if(R===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);const P=1/R;return e[0]=b*P,e[1]=(_*f*r-d*m*r-_*s*p+n*m*p+d*s*u-n*f*u)*P,e[2]=(o*m*r-_*l*r+_*s*c-n*m*c-o*s*u+n*l*u)*P,e[3]=(d*l*r-o*f*r-d*s*c+n*f*c+o*s*p-n*l*p)*P,e[4]=T*P,e[5]=(h*m*r-g*f*r+g*s*p-t*m*p-h*s*u+t*f*u)*P,e[6]=(g*l*r-a*m*r-g*s*c+t*m*c+a*s*u-t*l*u)*P,e[7]=(a*f*r-h*l*r+h*s*c-t*f*c-a*s*p+t*l*p)*P,e[8]=y*P,e[9]=(g*d*r-h*_*r-g*n*p+t*_*p+h*n*u-t*d*u)*P,e[10]=(a*_*r-g*o*r+g*n*c-t*_*c-a*n*u+t*o*u)*P,e[11]=(h*o*r-a*d*r-h*n*c+t*d*c+a*n*p-t*o*p)*P,e[12]=I*P,e[13]=(h*_*s-g*d*s+g*n*f-t*_*f-h*n*m+t*d*m)*P,e[14]=(g*o*s-a*_*s-g*n*l+t*_*l+a*n*m-t*o*m)*P,e[15]=(a*d*s-h*o*s+h*n*l-t*d*l-a*n*f+t*o*f)*P,this}scale(e){const t=this.elements,n=e.x,s=e.y,r=e.z;return t[0]*=n,t[4]*=s,t[8]*=r,t[1]*=n,t[5]*=s,t[9]*=r,t[2]*=n,t[6]*=s,t[10]*=r,t[3]*=n,t[7]*=s,t[11]*=r,this}getMaxScaleOnAxis(){const e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],s=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,s))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){const t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){const t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){const t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){const n=Math.cos(t),s=Math.sin(t),r=1-n,a=e.x,o=e.y,l=e.z,c=r*a,h=r*o;return this.set(c*a+n,c*o-s*l,c*l+s*o,0,c*o+s*l,h*o+n,h*l-s*a,0,c*l-s*o,h*l+s*a,r*l*l+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,s,r,a){return this.set(1,n,r,0,e,1,a,0,t,s,1,0,0,0,0,1),this}compose(e,t,n){const s=this.elements,r=t._x,a=t._y,o=t._z,l=t._w,c=r+r,h=a+a,d=o+o,f=r*c,p=r*h,g=r*d,_=a*h,m=a*d,u=o*d,b=l*c,T=l*h,y=l*d,I=n.x,R=n.y,P=n.z;return s[0]=(1-(_+u))*I,s[1]=(p+y)*I,s[2]=(g-T)*I,s[3]=0,s[4]=(p-y)*R,s[5]=(1-(f+u))*R,s[6]=(m+b)*R,s[7]=0,s[8]=(g+T)*P,s[9]=(m-b)*P,s[10]=(1-(f+_))*P,s[11]=0,s[12]=e.x,s[13]=e.y,s[14]=e.z,s[15]=1,this}decompose(e,t,n){const s=this.elements;let r=Ni.set(s[0],s[1],s[2]).length();const a=Ni.set(s[4],s[5],s[6]).length(),o=Ni.set(s[8],s[9],s[10]).length();this.determinant()<0&&(r=-r),e.x=s[12],e.y=s[13],e.z=s[14],_n.copy(this);const c=1/r,h=1/a,d=1/o;return _n.elements[0]*=c,_n.elements[1]*=c,_n.elements[2]*=c,_n.elements[4]*=h,_n.elements[5]*=h,_n.elements[6]*=h,_n.elements[8]*=d,_n.elements[9]*=d,_n.elements[10]*=d,t.setFromRotationMatrix(_n),n.x=r,n.y=a,n.z=o,this}makePerspective(e,t,n,s,r,a,o=On){const l=this.elements,c=2*r/(t-e),h=2*r/(n-s),d=(t+e)/(t-e),f=(n+s)/(n-s);let p,g;if(o===On)p=-(a+r)/(a-r),g=-2*a*r/(a-r);else if(o===zr)p=-a/(a-r),g=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return l[0]=c,l[4]=0,l[8]=d,l[12]=0,l[1]=0,l[5]=h,l[9]=f,l[13]=0,l[2]=0,l[6]=0,l[10]=p,l[14]=g,l[3]=0,l[7]=0,l[11]=-1,l[15]=0,this}makeOrthographic(e,t,n,s,r,a,o=On){const l=this.elements,c=1/(t-e),h=1/(n-s),d=1/(a-r),f=(t+e)*c,p=(n+s)*h;let g,_;if(o===On)g=(a+r)*d,_=-2*d;else if(o===zr)g=r*d,_=-1*d;else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return l[0]=2*c,l[4]=0,l[8]=0,l[12]=-f,l[1]=0,l[5]=2*h,l[9]=0,l[13]=-p,l[2]=0,l[6]=0,l[10]=_,l[14]=-g,l[3]=0,l[7]=0,l[11]=0,l[15]=1,this}equals(e){const t=this.elements,n=e.elements;for(let s=0;s<16;s++)if(t[s]!==n[s])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){const n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}}const Ni=new A,_n=new vt,Vd=new A(0,0,0),Wd=new A(1,1,1),Zn=new A,js=new A,Qt=new A,xl=new vt,yl=new zs;class Sn{constructor(e=0,t=0,n=0,s=Sn.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=n,this._order=s}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,s=this._order){return this._x=e,this._y=t,this._z=n,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){const s=e.elements,r=s[0],a=s[4],o=s[8],l=s[1],c=s[5],h=s[9],d=s[2],f=s[6],p=s[10];switch(t){case"XYZ":this._y=Math.asin(Ke(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,p),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(f,c),this._z=0);break;case"YXZ":this._x=Math.asin(-Ke(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,p),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-d,r),this._z=0);break;case"ZXY":this._x=Math.asin(Ke(f,-1,1)),Math.abs(f)<.9999999?(this._y=Math.atan2(-d,p),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-Ke(d,-1,1)),Math.abs(d)<.9999999?(this._x=Math.atan2(f,p),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(Ke(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-d,r)):(this._x=0,this._y=Math.atan2(o,p));break;case"XZY":this._z=Math.asin(-Ke(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(f,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,p),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return xl.makeRotationFromQuaternion(e),this.setFromRotationMatrix(xl,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return yl.setFromEuler(this),this.setFromQuaternion(yl,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}}Sn.DEFAULT_ORDER="XYZ";class $o{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}}let Xd=0;const Ml=new A,Fi=new zs,Ln=new vt,Js=new A,vs=new A,qd=new A,$d=new zs,Sl=new A(1,0,0),El=new A(0,1,0),bl=new A(0,0,1),Tl={type:"added"},Yd={type:"removed"},Bi={type:"childadded",child:null},ua={type:"childremoved",child:null};class It extends us{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Xd++}),this.uuid=kn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=It.DEFAULT_UP.clone();const e=new A,t=new Sn,n=new zs,s=new A(1,1,1);function r(){n.setFromEuler(t,!1)}function a(){t.setFromQuaternion(n,void 0,!1)}t._onChange(r),n._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:n},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new vt},normalMatrix:{value:new Ge}}),this.matrix=new vt,this.matrixWorld=new vt,this.matrixAutoUpdate=It.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=It.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new $o,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Fi.setFromAxisAngle(e,t),this.quaternion.multiply(Fi),this}rotateOnWorldAxis(e,t){return Fi.setFromAxisAngle(e,t),this.quaternion.premultiply(Fi),this}rotateX(e){return this.rotateOnAxis(Sl,e)}rotateY(e){return this.rotateOnAxis(El,e)}rotateZ(e){return this.rotateOnAxis(bl,e)}translateOnAxis(e,t){return Ml.copy(e).applyQuaternion(this.quaternion),this.position.add(Ml.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Sl,e)}translateY(e){return this.translateOnAxis(El,e)}translateZ(e){return this.translateOnAxis(bl,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(Ln.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?Js.copy(e):Js.set(e,t,n);const s=this.parent;this.updateWorldMatrix(!0,!1),vs.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?Ln.lookAt(vs,Js,this.up):Ln.lookAt(Js,vs,this.up),this.quaternion.setFromRotationMatrix(Ln),s&&(Ln.extractRotation(s.matrixWorld),Fi.setFromRotationMatrix(Ln),this.quaternion.premultiply(Fi.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Tl),Bi.child=e,this.dispatchEvent(Bi),Bi.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.remove(arguments[n]);return this}const t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(Yd),ua.child=e,this.dispatchEvent(ua),ua.child=null),this}removeFromParent(){const e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),Ln.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),Ln.multiply(e.parent.matrixWorld)),e.applyMatrix4(Ln),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Tl),Bi.child=e,this.dispatchEvent(Bi),Bi.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,s=this.children.length;n<s;n++){const a=this.children[n].getObjectByProperty(e,t);if(a!==void 0)return a}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);const s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(vs,e,qd),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(vs,$d,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);const t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}traverse(e){e(this);const t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);const t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].traverseVisible(e)}traverseAncestors(e){const t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);const t=this.children;for(let n=0,s=t.length;n<s;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t){const n=this.parent;if(e===!0&&n!==null&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),t===!0){const s=this.children;for(let r=0,a=s.length;r<a;r++)s[r].updateWorldMatrix(!1,!0)}}toJSON(e){const t=e===void 0||typeof e=="string",n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.6,type:"Object",generator:"Object3D.toJSON"});const s={};s.uuid=this.uuid,s.type=this.type,this.name!==""&&(s.name=this.name),this.castShadow===!0&&(s.castShadow=!0),this.receiveShadow===!0&&(s.receiveShadow=!0),this.visible===!1&&(s.visible=!1),this.frustumCulled===!1&&(s.frustumCulled=!1),this.renderOrder!==0&&(s.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(s.matrixAutoUpdate=!1),this.isInstancedMesh&&(s.type="InstancedMesh",s.count=this.count,s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.visibility=this._visibility,s.active=this._active,s.bounds=this._bounds.map(o=>({boxInitialized:o.boxInitialized,boxMin:o.box.min.toArray(),boxMax:o.box.max.toArray(),sphereInitialized:o.sphereInitialized,sphereRadius:o.sphere.radius,sphereCenter:o.sphere.center.toArray()})),s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.geometryCount=this._geometryCount,s.matricesTexture=this._matricesTexture.toJSON(e),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(s.boundingSphere={center:s.boundingSphere.center.toArray(),radius:s.boundingSphere.radius}),this.boundingBox!==null&&(s.boundingBox={min:s.boundingBox.min.toArray(),max:s.boundingBox.max.toArray()}));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(e.geometries,this.geometry);const o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){const l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){const d=l[c];r(e.shapes,d)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){const o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(e.materials,this.material[l]));s.material=o}else s.material=r(e.materials,this.material);if(this.children.length>0){s.children=[];for(let o=0;o<this.children.length;o++)s.children.push(this.children[o].toJSON(e).object)}if(this.animations.length>0){s.animations=[];for(let o=0;o<this.animations.length;o++){const l=this.animations[o];s.animations.push(r(e.animations,l))}}if(t){const o=a(e.geometries),l=a(e.materials),c=a(e.textures),h=a(e.images),d=a(e.shapes),f=a(e.skeletons),p=a(e.animations),g=a(e.nodes);o.length>0&&(n.geometries=o),l.length>0&&(n.materials=l),c.length>0&&(n.textures=c),h.length>0&&(n.images=h),d.length>0&&(n.shapes=d),f.length>0&&(n.skeletons=f),p.length>0&&(n.animations=p),g.length>0&&(n.nodes=g)}return n.object=s,n;function a(o){const l=[];for(const c in o){const h=o[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let n=0;n<e.children.length;n++){const s=e.children[n];this.add(s.clone())}return this}}It.DEFAULT_UP=new A(0,1,0);It.DEFAULT_MATRIX_AUTO_UPDATE=!0;It.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;const vn=new A,In=new A,fa=new A,Dn=new A,Oi=new A,ki=new A,wl=new A,pa=new A,ma=new A,ga=new A,_a=new mt,va=new mt,xa=new mt;class hn{constructor(e=new A,t=new A,n=new A){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,s){s.subVectors(n,t),vn.subVectors(e,t),s.cross(vn);const r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(e,t,n,s,r){vn.subVectors(s,t),In.subVectors(n,t),fa.subVectors(e,t);const a=vn.dot(vn),o=vn.dot(In),l=vn.dot(fa),c=In.dot(In),h=In.dot(fa),d=a*c-o*o;if(d===0)return r.set(0,0,0),null;const f=1/d,p=(c*l-o*h)*f,g=(a*h-o*l)*f;return r.set(1-p-g,g,p)}static containsPoint(e,t,n,s){return this.getBarycoord(e,t,n,s,Dn)===null?!1:Dn.x>=0&&Dn.y>=0&&Dn.x+Dn.y<=1}static getInterpolation(e,t,n,s,r,a,o,l){return this.getBarycoord(e,t,n,s,Dn)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,Dn.x),l.addScaledVector(a,Dn.y),l.addScaledVector(o,Dn.z),l)}static getInterpolatedAttribute(e,t,n,s,r,a){return _a.setScalar(0),va.setScalar(0),xa.setScalar(0),_a.fromBufferAttribute(e,t),va.fromBufferAttribute(e,n),xa.fromBufferAttribute(e,s),a.setScalar(0),a.addScaledVector(_a,r.x),a.addScaledVector(va,r.y),a.addScaledVector(xa,r.z),a}static isFrontFacing(e,t,n,s){return vn.subVectors(n,t),In.subVectors(e,t),vn.cross(In).dot(s)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,s){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[s]),this}setFromAttributeAndIndices(e,t,n,s){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,s),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return vn.subVectors(this.c,this.b),In.subVectors(this.a,this.b),vn.cross(In).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return hn.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return hn.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,n,s,r){return hn.getInterpolation(e,this.a,this.b,this.c,t,n,s,r)}containsPoint(e){return hn.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return hn.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){const n=this.a,s=this.b,r=this.c;let a,o;Oi.subVectors(s,n),ki.subVectors(r,n),pa.subVectors(e,n);const l=Oi.dot(pa),c=ki.dot(pa);if(l<=0&&c<=0)return t.copy(n);ma.subVectors(e,s);const h=Oi.dot(ma),d=ki.dot(ma);if(h>=0&&d<=h)return t.copy(s);const f=l*d-h*c;if(f<=0&&l>=0&&h<=0)return a=l/(l-h),t.copy(n).addScaledVector(Oi,a);ga.subVectors(e,r);const p=Oi.dot(ga),g=ki.dot(ga);if(g>=0&&p<=g)return t.copy(r);const _=p*c-l*g;if(_<=0&&c>=0&&g<=0)return o=c/(c-g),t.copy(n).addScaledVector(ki,o);const m=h*g-p*d;if(m<=0&&d-h>=0&&p-g>=0)return wl.subVectors(r,s),o=(d-h)/(d-h+(p-g)),t.copy(s).addScaledVector(wl,o);const u=1/(m+_+f);return a=_*u,o=f*u,t.copy(n).addScaledVector(Oi,a).addScaledVector(ki,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}}const $c={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},jn={h:0,s:0,l:0},Qs={h:0,s:0,l:0};function ya(i,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?i+(e-i)*6*t:t<1/2?e:t<2/3?i+(e-i)*6*(2/3-t):i}class He{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){const s=e;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=Ut){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,at.toWorkingColorSpace(this,t),this}setRGB(e,t,n,s=at.workingColorSpace){return this.r=e,this.g=t,this.b=n,at.toWorkingColorSpace(this,s),this}setHSL(e,t,n,s=at.workingColorSpace){if(e=qo(e,1),t=Ke(t,0,1),n=Ke(n,0,1),t===0)this.r=this.g=this.b=n;else{const r=n<=.5?n*(1+t):n+t-n*t,a=2*n-r;this.r=ya(a,r,e+1/3),this.g=ya(a,r,e),this.b=ya(a,r,e-1/3)}return at.toWorkingColorSpace(this,s),this}setStyle(e,t=Ut){function n(r){r!==void 0&&parseFloat(r)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(e)){let r;const a=s[1],o=s[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,t);if(r=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setRGB(Math.min(100,parseInt(r[1],10))/100,Math.min(100,parseInt(r[2],10))/100,Math.min(100,parseInt(r[3],10))/100,t);break;case"hsl":case"hsla":if(r=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,t);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(e)){const r=s[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,t);if(a===6)return this.setHex(parseInt(r,16),t);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=Ut){const n=$c[e.toLowerCase()];return n!==void 0?this.setHex(n,t):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=zn(e.r),this.g=zn(e.g),this.b=zn(e.b),this}copyLinearToSRGB(e){return this.r=is(e.r),this.g=is(e.g),this.b=is(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=Ut){return at.fromWorkingColorSpace(Vt.copy(this),e),Math.round(Ke(Vt.r*255,0,255))*65536+Math.round(Ke(Vt.g*255,0,255))*256+Math.round(Ke(Vt.b*255,0,255))}getHexString(e=Ut){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=at.workingColorSpace){at.fromWorkingColorSpace(Vt.copy(this),t);const n=Vt.r,s=Vt.g,r=Vt.b,a=Math.max(n,s,r),o=Math.min(n,s,r);let l,c;const h=(o+a)/2;if(o===a)l=0,c=0;else{const d=a-o;switch(c=h<=.5?d/(a+o):d/(2-a-o),a){case n:l=(s-r)/d+(s<r?6:0);break;case s:l=(r-n)/d+2;break;case r:l=(n-s)/d+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=at.workingColorSpace){return at.fromWorkingColorSpace(Vt.copy(this),t),e.r=Vt.r,e.g=Vt.g,e.b=Vt.b,e}getStyle(e=Ut){at.fromWorkingColorSpace(Vt.copy(this),e);const t=Vt.r,n=Vt.g,s=Vt.b;return e!==Ut?`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(s*255)})`}offsetHSL(e,t,n){return this.getHSL(jn),this.setHSL(jn.h+e,jn.s+t,jn.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(jn),e.getHSL(Qs);const n=Is(jn.h,Qs.h,t),s=Is(jn.s,Qs.s,t),r=Is(jn.l,Qs.l,t);return this.setHSL(n,s,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){const t=this.r,n=this.g,s=this.b,r=e.elements;return this.r=r[0]*t+r[3]*n+r[6]*s,this.g=r[1]*t+r[4]*n+r[7]*s,this.b=r[2]*t+r[5]*n+r[8]*s,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}}const Vt=new He;He.NAMES=$c;let Kd=0;class Xn extends us{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Kd++}),this.uuid=kn(),this.name="",this.type="Material",this.blending=ts,this.side=ri,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Wa,this.blendDst=Xa,this.blendEquation=vi,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new He(0,0,0),this.blendAlpha=0,this.depthFunc=ss,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=ul,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Pi,this.stencilZFail=Pi,this.stencilZPass=Pi,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(const t in e){const n=e[t];if(n===void 0){console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);continue}const s=this[t];if(s===void 0){console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(n):s&&s.isVector3&&n&&n.isVector3?s.copy(n):this[t]=n}}toJSON(e){const t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});const n={metadata:{version:4.6,type:"Material",generator:"Material.toJSON"}};n.uuid=this.uuid,n.type=this.type,this.name!==""&&(n.name=this.name),this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.shadowSide!==null&&(n.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),this.blending!==ts&&(n.blending=this.blending),this.side!==ri&&(n.side=this.side),this.vertexColors===!0&&(n.vertexColors=!0),this.opacity<1&&(n.opacity=this.opacity),this.transparent===!0&&(n.transparent=!0),this.blendSrc!==Wa&&(n.blendSrc=this.blendSrc),this.blendDst!==Xa&&(n.blendDst=this.blendDst),this.blendEquation!==vi&&(n.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(n.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(n.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(n.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(n.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(n.blendAlpha=this.blendAlpha),this.depthFunc!==ss&&(n.depthFunc=this.depthFunc),this.depthTest===!1&&(n.depthTest=this.depthTest),this.depthWrite===!1&&(n.depthWrite=this.depthWrite),this.colorWrite===!1&&(n.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(n.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==ul&&(n.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(n.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(n.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==Pi&&(n.stencilFail=this.stencilFail),this.stencilZFail!==Pi&&(n.stencilZFail=this.stencilZFail),this.stencilZPass!==Pi&&(n.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(n.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(n.rotation=this.rotation),this.polygonOffset===!0&&(n.polygonOffset=!0),this.polygonOffsetFactor!==0&&(n.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(n.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(n.linewidth=this.linewidth),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.dithering===!0&&(n.dithering=!0),this.alphaTest>0&&(n.alphaTest=this.alphaTest),this.alphaHash===!0&&(n.alphaHash=!0),this.alphaToCoverage===!0&&(n.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(n.premultipliedAlpha=!0),this.forceSinglePass===!0&&(n.forceSinglePass=!0),this.wireframe===!0&&(n.wireframe=!0),this.wireframeLinewidth>1&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(n.flatShading=!0),this.visible===!1&&(n.visible=!1),this.toneMapped===!1&&(n.toneMapped=!1),this.fog===!1&&(n.fog=!1),Object.keys(this.userData).length>0&&(n.userData=this.userData);function s(r){const a=[];for(const o in r){const l=r[o];delete l.metadata,a.push(l)}return a}if(t){const r=s(e.textures),a=s(e.images);r.length>0&&(n.textures=r),a.length>0&&(n.images=a)}return n}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;const t=e.clippingPlanes;let n=null;if(t!==null){const s=t.length;n=new Array(s);for(let r=0;r!==s;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}onBuild(){console.warn("Material: onBuild() has been removed.")}}class qe extends Xn{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new He(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Sn,this.combine=Yr,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}}const Ct=new A,er=new Oe;class rn{constructor(e,t,n=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=n,this.usage=Co,this.updateRanges=[],this.gpuType=Bn,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[e+s]=t.array[n+s];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)er.fromBufferAttribute(this,t),er.applyMatrix3(e),this.setXY(t,er.x,er.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)Ct.fromBufferAttribute(this,t),Ct.applyMatrix3(e),this.setXYZ(t,Ct.x,Ct.y,Ct.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)Ct.fromBufferAttribute(this,t),Ct.applyMatrix4(e),this.setXYZ(t,Ct.x,Ct.y,Ct.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)Ct.fromBufferAttribute(this,t),Ct.applyNormalMatrix(e),this.setXYZ(t,Ct.x,Ct.y,Ct.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)Ct.fromBufferAttribute(this,t),Ct.transformDirection(e),this.setXYZ(t,Ct.x,Ct.y,Ct.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=xn(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=ft(n,this.array)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=xn(t,this.array)),t}setX(e,t){return this.normalized&&(t=ft(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=xn(t,this.array)),t}setY(e,t){return this.normalized&&(t=ft(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=xn(t,this.array)),t}setZ(e,t){return this.normalized&&(t=ft(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=xn(t,this.array)),t}setW(e,t){return this.normalized&&(t=ft(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=ft(t,this.array),n=ft(n,this.array)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,s){return e*=this.itemSize,this.normalized&&(t=ft(t,this.array),n=ft(n,this.array),s=ft(s,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=s,this}setXYZW(e,t,n,s,r){return e*=this.itemSize,this.normalized&&(t=ft(t,this.array),n=ft(n,this.array),s=ft(s,this.array),r=ft(r,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=s,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){const e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==Co&&(e.usage=this.usage),e}}class Yc extends rn{constructor(e,t,n){super(new Uint16Array(e),t,n)}}class Kc extends rn{constructor(e,t,n){super(new Uint32Array(e),t,n)}}class Mt extends rn{constructor(e,t,n){super(new Float32Array(e),t,n)}}let Zd=0;const cn=new vt,Ma=new It,zi=new A,en=new Gs,xs=new Gs,Ot=new A;class Bt extends us{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Zd++}),this.uuid=kn(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(Wc(e)?Kc:Yc)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){const t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);const n=this.attributes.normal;if(n!==void 0){const r=new Ge().getNormalMatrix(e);n.applyNormalMatrix(r),n.needsUpdate=!0}const s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(e),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return cn.makeRotationFromQuaternion(e),this.applyMatrix4(cn),this}rotateX(e){return cn.makeRotationX(e),this.applyMatrix4(cn),this}rotateY(e){return cn.makeRotationY(e),this.applyMatrix4(cn),this}rotateZ(e){return cn.makeRotationZ(e),this.applyMatrix4(cn),this}translate(e,t,n){return cn.makeTranslation(e,t,n),this.applyMatrix4(cn),this}scale(e,t,n){return cn.makeScale(e,t,n),this.applyMatrix4(cn),this}lookAt(e){return Ma.lookAt(e),Ma.updateMatrix(),this.applyMatrix4(Ma.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(zi).negate(),this.translate(zi.x,zi.y,zi.z),this}setFromPoints(e){const t=this.getAttribute("position");if(t===void 0){const n=[];for(let s=0,r=e.length;s<r;s++){const a=e[s];n.push(a.x,a.y,a.z||0)}this.setAttribute("position",new Mt(n,3))}else{const n=Math.min(e.length,t.count);for(let s=0;s<n;s++){const r=e[s];t.setXYZ(s,r.x,r.y,r.z||0)}e.length>t.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Gs);const e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new A(-1/0,-1/0,-1/0),new A(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let n=0,s=t.length;n<s;n++){const r=t[n];en.setFromBufferAttribute(r),this.morphTargetsRelative?(Ot.addVectors(this.boundingBox.min,en.min),this.boundingBox.expandByPoint(Ot),Ot.addVectors(this.boundingBox.max,en.max),this.boundingBox.expandByPoint(Ot)):(this.boundingBox.expandByPoint(en.min),this.boundingBox.expandByPoint(en.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Hs);const e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new A,1/0);return}if(e){const n=this.boundingSphere.center;if(en.setFromBufferAttribute(e),t)for(let r=0,a=t.length;r<a;r++){const o=t[r];xs.setFromBufferAttribute(o),this.morphTargetsRelative?(Ot.addVectors(en.min,xs.min),en.expandByPoint(Ot),Ot.addVectors(en.max,xs.max),en.expandByPoint(Ot)):(en.expandByPoint(xs.min),en.expandByPoint(xs.max))}en.getCenter(n);let s=0;for(let r=0,a=e.count;r<a;r++)Ot.fromBufferAttribute(e,r),s=Math.max(s,n.distanceToSquared(Ot));if(t)for(let r=0,a=t.length;r<a;r++){const o=t[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)Ot.fromBufferAttribute(o,c),l&&(zi.fromBufferAttribute(e,c),Ot.add(zi)),s=Math.max(s,n.distanceToSquared(Ot))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){const e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}const n=t.position,s=t.normal,r=t.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new rn(new Float32Array(4*n.count),4));const a=this.getAttribute("tangent"),o=[],l=[];for(let C=0;C<n.count;C++)o[C]=new A,l[C]=new A;const c=new A,h=new A,d=new A,f=new Oe,p=new Oe,g=new Oe,_=new A,m=new A;function u(C,M,v){c.fromBufferAttribute(n,C),h.fromBufferAttribute(n,M),d.fromBufferAttribute(n,v),f.fromBufferAttribute(r,C),p.fromBufferAttribute(r,M),g.fromBufferAttribute(r,v),h.sub(c),d.sub(c),p.sub(f),g.sub(f);const D=1/(p.x*g.y-g.x*p.y);isFinite(D)&&(_.copy(h).multiplyScalar(g.y).addScaledVector(d,-p.y).multiplyScalar(D),m.copy(d).multiplyScalar(p.x).addScaledVector(h,-g.x).multiplyScalar(D),o[C].add(_),o[M].add(_),o[v].add(_),l[C].add(m),l[M].add(m),l[v].add(m))}let b=this.groups;b.length===0&&(b=[{start:0,count:e.count}]);for(let C=0,M=b.length;C<M;++C){const v=b[C],D=v.start,V=v.count;for(let z=D,J=D+V;z<J;z+=3)u(e.getX(z+0),e.getX(z+1),e.getX(z+2))}const T=new A,y=new A,I=new A,R=new A;function P(C){I.fromBufferAttribute(s,C),R.copy(I);const M=o[C];T.copy(M),T.sub(I.multiplyScalar(I.dot(M))).normalize(),y.crossVectors(R,M);const D=y.dot(l[C])<0?-1:1;a.setXYZW(C,T.x,T.y,T.z,D)}for(let C=0,M=b.length;C<M;++C){const v=b[C],D=v.start,V=v.count;for(let z=D,J=D+V;z<J;z+=3)P(e.getX(z+0)),P(e.getX(z+1)),P(e.getX(z+2))}}computeVertexNormals(){const e=this.index,t=this.getAttribute("position");if(t!==void 0){let n=this.getAttribute("normal");if(n===void 0)n=new rn(new Float32Array(t.count*3),3),this.setAttribute("normal",n);else for(let f=0,p=n.count;f<p;f++)n.setXYZ(f,0,0,0);const s=new A,r=new A,a=new A,o=new A,l=new A,c=new A,h=new A,d=new A;if(e)for(let f=0,p=e.count;f<p;f+=3){const g=e.getX(f+0),_=e.getX(f+1),m=e.getX(f+2);s.fromBufferAttribute(t,g),r.fromBufferAttribute(t,_),a.fromBufferAttribute(t,m),h.subVectors(a,r),d.subVectors(s,r),h.cross(d),o.fromBufferAttribute(n,g),l.fromBufferAttribute(n,_),c.fromBufferAttribute(n,m),o.add(h),l.add(h),c.add(h),n.setXYZ(g,o.x,o.y,o.z),n.setXYZ(_,l.x,l.y,l.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let f=0,p=t.count;f<p;f+=3)s.fromBufferAttribute(t,f+0),r.fromBufferAttribute(t,f+1),a.fromBufferAttribute(t,f+2),h.subVectors(a,r),d.subVectors(s,r),h.cross(d),n.setXYZ(f+0,h.x,h.y,h.z),n.setXYZ(f+1,h.x,h.y,h.z),n.setXYZ(f+2,h.x,h.y,h.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){const e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)Ot.fromBufferAttribute(e,t),Ot.normalize(),e.setXYZ(t,Ot.x,Ot.y,Ot.z)}toNonIndexed(){function e(o,l){const c=o.array,h=o.itemSize,d=o.normalized,f=new c.constructor(l.length*h);let p=0,g=0;for(let _=0,m=l.length;_<m;_++){o.isInterleavedBufferAttribute?p=l[_]*o.data.stride+o.offset:p=l[_]*h;for(let u=0;u<h;u++)f[g++]=c[p++]}return new rn(f,h,d)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;const t=new Bt,n=this.index.array,s=this.attributes;for(const o in s){const l=s[o],c=e(l,n);t.setAttribute(o,c)}const r=this.morphAttributes;for(const o in r){const l=[],c=r[o];for(let h=0,d=c.length;h<d;h++){const f=c[h],p=e(f,n);l.push(p)}t.morphAttributes[o]=l}t.morphTargetsRelative=this.morphTargetsRelative;const a=this.groups;for(let o=0,l=a.length;o<l;o++){const c=a[o];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){const e={metadata:{version:4.6,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){const l=this.parameters;for(const c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};const t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});const n=this.attributes;for(const l in n){const c=n[l];e.data.attributes[l]=c.toJSON(e.data)}const s={};let r=!1;for(const l in this.morphAttributes){const c=this.morphAttributes[l],h=[];for(let d=0,f=c.length;d<f;d++){const p=c[d];h.push(p.toJSON(e.data))}h.length>0&&(s[l]=h,r=!0)}r&&(e.data.morphAttributes=s,e.data.morphTargetsRelative=this.morphTargetsRelative);const a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));const o=this.boundingSphere;return o!==null&&(e.data.boundingSphere={center:o.center.toArray(),radius:o.radius}),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;const t={};this.name=e.name;const n=e.index;n!==null&&this.setIndex(n.clone(t));const s=e.attributes;for(const c in s){const h=s[c];this.setAttribute(c,h.clone(t))}const r=e.morphAttributes;for(const c in r){const h=[],d=r[c];for(let f=0,p=d.length;f<p;f++)h.push(d[f].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;const a=e.groups;for(let c=0,h=a.length;c<h;c++){const d=a[c];this.addGroup(d.start,d.count,d.materialIndex)}const o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());const l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}}const Al=new vt,di=new Zr,tr=new Hs,Rl=new A,nr=new A,ir=new A,sr=new A,Sa=new A,rr=new A,Cl=new A,ar=new A;class ue extends It{constructor(e=new Bt,t=new qe){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){const t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){const s=t[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){const o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(e,t){const n=this.geometry,s=n.attributes.position,r=n.morphAttributes.position,a=n.morphTargetsRelative;t.fromBufferAttribute(s,e);const o=this.morphTargetInfluences;if(r&&o){rr.set(0,0,0);for(let l=0,c=r.length;l<c;l++){const h=o[l],d=r[l];h!==0&&(Sa.fromBufferAttribute(d,e),a?rr.addScaledVector(Sa,h):rr.addScaledVector(Sa.sub(t),h))}t.add(rr)}return t}raycast(e,t){const n=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),tr.copy(n.boundingSphere),tr.applyMatrix4(r),di.copy(e.ray).recast(e.near),!(tr.containsPoint(di.origin)===!1&&(di.intersectSphere(tr,Rl)===null||di.origin.distanceToSquared(Rl)>(e.far-e.near)**2))&&(Al.copy(r).invert(),di.copy(e.ray).applyMatrix4(Al),!(n.boundingBox!==null&&di.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,di)))}_computeIntersections(e,t,n){let s;const r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,d=r.attributes.normal,f=r.groups,p=r.drawRange;if(o!==null)if(Array.isArray(a))for(let g=0,_=f.length;g<_;g++){const m=f[g],u=a[m.materialIndex],b=Math.max(m.start,p.start),T=Math.min(o.count,Math.min(m.start+m.count,p.start+p.count));for(let y=b,I=T;y<I;y+=3){const R=o.getX(y),P=o.getX(y+1),C=o.getX(y+2);s=or(this,u,e,n,c,h,d,R,P,C),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=m.materialIndex,t.push(s))}}else{const g=Math.max(0,p.start),_=Math.min(o.count,p.start+p.count);for(let m=g,u=_;m<u;m+=3){const b=o.getX(m),T=o.getX(m+1),y=o.getX(m+2);s=or(this,a,e,n,c,h,d,b,T,y),s&&(s.faceIndex=Math.floor(m/3),t.push(s))}}else if(l!==void 0)if(Array.isArray(a))for(let g=0,_=f.length;g<_;g++){const m=f[g],u=a[m.materialIndex],b=Math.max(m.start,p.start),T=Math.min(l.count,Math.min(m.start+m.count,p.start+p.count));for(let y=b,I=T;y<I;y+=3){const R=y,P=y+1,C=y+2;s=or(this,u,e,n,c,h,d,R,P,C),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=m.materialIndex,t.push(s))}}else{const g=Math.max(0,p.start),_=Math.min(l.count,p.start+p.count);for(let m=g,u=_;m<u;m+=3){const b=m,T=m+1,y=m+2;s=or(this,a,e,n,c,h,d,b,T,y),s&&(s.faceIndex=Math.floor(m/3),t.push(s))}}}}function jd(i,e,t,n,s,r,a,o){let l;if(e.side===Yt?l=n.intersectTriangle(a,r,s,!0,o):l=n.intersectTriangle(s,r,a,e.side===ri,o),l===null)return null;ar.copy(o),ar.applyMatrix4(i.matrixWorld);const c=t.ray.origin.distanceTo(ar);return c<t.near||c>t.far?null:{distance:c,point:ar.clone(),object:i}}function or(i,e,t,n,s,r,a,o,l,c){i.getVertexPosition(o,nr),i.getVertexPosition(l,ir),i.getVertexPosition(c,sr);const h=jd(i,e,t,n,nr,ir,sr,Cl);if(h){const d=new A;hn.getBarycoord(Cl,nr,ir,sr,d),s&&(h.uv=hn.getInterpolatedAttribute(s,o,l,c,d,new Oe)),r&&(h.uv1=hn.getInterpolatedAttribute(r,o,l,c,d,new Oe)),a&&(h.normal=hn.getInterpolatedAttribute(a,o,l,c,d,new A),h.normal.dot(n.direction)>0&&h.normal.multiplyScalar(-1));const f={a:o,b:l,c,normal:new A,materialIndex:0};hn.getNormal(nr,ir,sr,f.normal),h.face=f,h.barycoord=d}return h}class ct extends Bt{constructor(e=1,t=1,n=1,s=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:n,widthSegments:s,heightSegments:r,depthSegments:a};const o=this;s=Math.floor(s),r=Math.floor(r),a=Math.floor(a);const l=[],c=[],h=[],d=[];let f=0,p=0;g("z","y","x",-1,-1,n,t,e,a,r,0),g("z","y","x",1,-1,n,t,-e,a,r,1),g("x","z","y",1,1,e,n,t,s,a,2),g("x","z","y",1,-1,e,n,-t,s,a,3),g("x","y","z",1,-1,e,t,n,s,r,4),g("x","y","z",-1,-1,e,t,-n,s,r,5),this.setIndex(l),this.setAttribute("position",new Mt(c,3)),this.setAttribute("normal",new Mt(h,3)),this.setAttribute("uv",new Mt(d,2));function g(_,m,u,b,T,y,I,R,P,C,M){const v=y/P,D=I/C,V=y/2,z=I/2,J=R/2,X=P+1,j=C+1;let ie=0,$=0;const le=new A;for(let U=0;U<j;U++){const Y=U*D-z;for(let q=0;q<X;q++){const be=q*v-V;le[_]=be*b,le[m]=Y*T,le[u]=J,c.push(le.x,le.y,le.z),le[_]=0,le[m]=0,le[u]=R>0?1:-1,h.push(le.x,le.y,le.z),d.push(q/P),d.push(1-U/C),ie+=1}}for(let U=0;U<C;U++)for(let Y=0;Y<P;Y++){const q=f+Y+X*U,be=f+Y+X*(U+1),G=f+(Y+1)+X*(U+1),ne=f+(Y+1)+X*U;l.push(q,be,ne),l.push(be,G,ne),$+=6}o.addGroup(p,$,M),p+=$,f+=ie}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new ct(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}}function hs(i){const e={};for(const t in i){e[t]={};for(const n in i[t]){const s=i[t][n];s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)?s.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][n]=null):e[t][n]=s.clone():Array.isArray(s)?e[t][n]=s.slice():e[t][n]=s}}return e}function $t(i){const e={};for(let t=0;t<i.length;t++){const n=hs(i[t]);for(const s in n)e[s]=n[s]}return e}function Jd(i){const e=[];for(let t=0;t<i.length;t++)e.push(i[t].clone());return e}function Zc(i){const e=i.getRenderTarget();return e===null?i.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:at.workingColorSpace}const Qd={clone:hs,merge:$t};var eu=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,tu=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;class ai extends Xn{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=eu,this.fragmentShader=tu,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=hs(e.uniforms),this.uniformsGroups=Jd(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this}toJSON(e){const t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(const s in this.uniforms){const a=this.uniforms[s].value;a&&a.isTexture?t.uniforms[s]={type:"t",value:a.toJSON(e).uuid}:a&&a.isColor?t.uniforms[s]={type:"c",value:a.getHex()}:a&&a.isVector2?t.uniforms[s]={type:"v2",value:a.toArray()}:a&&a.isVector3?t.uniforms[s]={type:"v3",value:a.toArray()}:a&&a.isVector4?t.uniforms[s]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?t.uniforms[s]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?t.uniforms[s]={type:"m4",value:a.toArray()}:t.uniforms[s]={value:a}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;const n={};for(const s in this.extensions)this.extensions[s]===!0&&(n[s]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}}class jc extends It{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new vt,this.projectionMatrix=new vt,this.projectionMatrixInverse=new vt,this.coordinateSystem=On}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}}const Jn=new A,Pl=new Oe,Ll=new Oe;class nn extends jc{constructor(e=50,t=1,n=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=n,this.far=s,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){const t=.5*this.getFilmHeight()/e;this.fov=Os*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){const e=Math.tan(Ls*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return Os*2*Math.atan(Math.tan(Ls*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){Jn.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Jn.x,Jn.y).multiplyScalar(-e/Jn.z),Jn.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Jn.x,Jn.y).multiplyScalar(-e/Jn.z)}getViewSize(e,t){return this.getViewBounds(e,Pl,Ll),t.subVectors(Ll,Pl)}setViewOffset(e,t,n,s,r,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const e=this.near;let t=e*Math.tan(Ls*.5*this.fov)/this.zoom,n=2*t,s=this.aspect*n,r=-.5*s;const a=this.view;if(this.view!==null&&this.view.enabled){const l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*s/l,t-=a.offsetY*n/c,s*=a.width/l,n*=a.height/c}const o=this.filmOffset;o!==0&&(r+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,t,t-n,e,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){const t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}}const Gi=-90,Hi=1;class nu extends It{constructor(e,t,n){super(),this.type="CubeCamera",this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;const s=new nn(Gi,Hi,e,t);s.layers=this.layers,this.add(s);const r=new nn(Gi,Hi,e,t);r.layers=this.layers,this.add(r);const a=new nn(Gi,Hi,e,t);a.layers=this.layers,this.add(a);const o=new nn(Gi,Hi,e,t);o.layers=this.layers,this.add(o);const l=new nn(Gi,Hi,e,t);l.layers=this.layers,this.add(l);const c=new nn(Gi,Hi,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){const e=this.coordinateSystem,t=this.children.concat(),[n,s,r,a,o,l]=t;for(const c of t)this.remove(c);if(e===On)n.up.set(0,1,0),n.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===zr)n.up.set(0,-1,0),n.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(const c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();const{renderTarget:n,activeMipmapLevel:s}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());const[r,a,o,l,c,h]=this.children,d=e.getRenderTarget(),f=e.getActiveCubeFace(),p=e.getActiveMipmapLevel(),g=e.xr.enabled;e.xr.enabled=!1;const _=n.texture.generateMipmaps;n.texture.generateMipmaps=!1,e.setRenderTarget(n,0,s),e.render(t,r),e.setRenderTarget(n,1,s),e.render(t,a),e.setRenderTarget(n,2,s),e.render(t,o),e.setRenderTarget(n,3,s),e.render(t,l),e.setRenderTarget(n,4,s),e.render(t,c),n.texture.generateMipmaps=_,e.setRenderTarget(n,5,s),e.render(t,h),e.setRenderTarget(d,f,p),e.xr.enabled=g,n.texture.needsPMREMUpdate=!0}}class Jc extends Kt{constructor(e,t,n,s,r,a,o,l,c,h){e=e!==void 0?e:[],t=t!==void 0?t:rs,super(e,t,n,s,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}}class iu extends Ei{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;const n={width:e,height:e,depth:1},s=[n,n,n,n,n,n];this.texture=new Jc(s,t.mapping,t.wrapS,t.wrapT,t.magFilter,t.minFilter,t.format,t.type,t.anisotropy,t.colorSpace),this.texture.isRenderTargetTexture=!0,this.texture.generateMipmaps=t.generateMipmaps!==void 0?t.generateMipmaps:!1,this.texture.minFilter=t.minFilter!==void 0?t.minFilter:Tn}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;const n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new ct(5,5,5),r=new ai({name:"CubemapFromEquirect",uniforms:hs(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:Yt,blending:ni});r.uniforms.tEquirect.value=t;const a=new ue(s,r),o=t.minFilter;return t.minFilter===ti&&(t.minFilter=Tn),new nu(1,10,this).update(e,a),t.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(e,t,n,s){const r=e.getRenderTarget();for(let a=0;a<6;a++)e.setRenderTarget(this,a),e.clear(t,n,s);e.setRenderTarget(r)}}class Yo{constructor(e,t=25e-5){this.isFogExp2=!0,this.name="",this.color=new He(e),this.density=t}clone(){return new Yo(this.color,this.density)}toJSON(){return{type:"FogExp2",name:this.name,color:this.color.getHex(),density:this.density}}}class su extends It{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Sn,this.environmentIntensity=1,this.environmentRotation=new Sn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){const t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(t.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(t.object.backgroundIntensity=this.backgroundIntensity),t.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(t.object.environmentIntensity=this.environmentIntensity),t.object.environmentRotation=this.environmentRotation.toArray(),t}}class ru{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e!==void 0?e.length/t:0,this.usage=Co,this.updateRanges=[],this.version=0,this.uuid=kn()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let s=0,r=this.stride;s<r;s++)this.array[e+s]=t.array[n+s];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=kn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);const t=new this.array.constructor(e.arrayBuffers[this.array.buffer._uuid]),n=new this.constructor(t,this.stride);return n.setUsage(this.usage),n}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){return e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=kn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer))),{uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride}}}const qt=new A;class Hr{constructor(e,t,n,s=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=e,this.itemSize=t,this.offset=n,this.normalized=s}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)qt.fromBufferAttribute(this,t),qt.applyMatrix4(e),this.setXYZ(t,qt.x,qt.y,qt.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)qt.fromBufferAttribute(this,t),qt.applyNormalMatrix(e),this.setXYZ(t,qt.x,qt.y,qt.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)qt.fromBufferAttribute(this,t),qt.transformDirection(e),this.setXYZ(t,qt.x,qt.y,qt.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=xn(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=ft(n,this.array)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=ft(t,this.array)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=ft(t,this.array)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=ft(t,this.array)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=ft(t,this.array)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=xn(t,this.array)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=xn(t,this.array)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=xn(t,this.array)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=xn(t,this.array)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=ft(t,this.array),n=ft(n,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,s){return e=e*this.data.stride+this.offset,this.normalized&&(t=ft(t,this.array),n=ft(n,this.array),s=ft(s,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=s,this}setXYZW(e,t,n,s,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=ft(t,this.array),n=ft(n,this.array),s=ft(s,this.array),r=ft(r,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=s,this.data.array[e+3]=r,this}clone(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");const t=[];for(let n=0;n<this.count;n++){const s=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[s+r])}return new rn(new this.array.constructor(t),this.itemSize,this.normalized)}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.clone(e)),new Hr(e.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){console.log("THREE.InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");const t=[];for(let n=0;n<this.count;n++){const s=n*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)t.push(this.data.array[s+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:t,normalized:this.normalized}}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}}class Qc extends Xn{constructor(e){super(),this.isSpriteMaterial=!0,this.type="SpriteMaterial",this.color=new He(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.rotation=e.rotation,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}}let Vi;const ys=new A,Wi=new A,Xi=new A,qi=new Oe,Ms=new Oe,eh=new vt,lr=new A,Ss=new A,cr=new A,Il=new Oe,Ea=new Oe,Dl=new Oe;class au extends It{constructor(e=new Qc){if(super(),this.isSprite=!0,this.type="Sprite",Vi===void 0){Vi=new Bt;const t=new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),n=new ru(t,5);Vi.setIndex([0,1,2,0,2,3]),Vi.setAttribute("position",new Hr(n,3,0,!1)),Vi.setAttribute("uv",new Hr(n,2,3,!1))}this.geometry=Vi,this.material=e,this.center=new Oe(.5,.5)}raycast(e,t){e.camera===null&&console.error('THREE.Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'),Wi.setFromMatrixScale(this.matrixWorld),eh.copy(e.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(e.camera.matrixWorldInverse,this.matrixWorld),Xi.setFromMatrixPosition(this.modelViewMatrix),e.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&Wi.multiplyScalar(-Xi.z);const n=this.material.rotation;let s,r;n!==0&&(r=Math.cos(n),s=Math.sin(n));const a=this.center;hr(lr.set(-.5,-.5,0),Xi,a,Wi,s,r),hr(Ss.set(.5,-.5,0),Xi,a,Wi,s,r),hr(cr.set(.5,.5,0),Xi,a,Wi,s,r),Il.set(0,0),Ea.set(1,0),Dl.set(1,1);let o=e.ray.intersectTriangle(lr,Ss,cr,!1,ys);if(o===null&&(hr(Ss.set(-.5,.5,0),Xi,a,Wi,s,r),Ea.set(0,1),o=e.ray.intersectTriangle(lr,cr,Ss,!1,ys),o===null))return;const l=e.ray.origin.distanceTo(ys);l<e.near||l>e.far||t.push({distance:l,point:ys.clone(),uv:hn.getInterpolation(ys,lr,Ss,cr,Il,Ea,Dl,new Oe),face:null,object:this})}copy(e,t){return super.copy(e,t),e.center!==void 0&&this.center.copy(e.center),this.material=e.material,this}}function hr(i,e,t,n,s,r){qi.subVectors(i,t).addScalar(.5).multiply(n),s!==void 0?(Ms.x=r*qi.x-s*qi.y,Ms.y=s*qi.x+r*qi.y):Ms.copy(qi),i.copy(e),i.x+=Ms.x,i.y+=Ms.y,i.applyMatrix4(eh)}const ba=new A,ou=new A,lu=new Ge;class mi{constructor(e=new A(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,s){return this.normal.set(e,t,n),this.constant=s,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){const s=ba.subVectors(n,t).cross(ou.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(s,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){const e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t){const n=e.delta(ba),s=this.normal.dot(n);if(s===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;const r=-(e.start.dot(this.normal)+this.constant)/s;return r<0||r>1?null:t.copy(e.start).addScaledVector(n,r)}intersectsLine(e){const t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){const n=t||lu.getNormalMatrix(e),s=this.coplanarPoint(ba).applyMatrix4(e),r=this.normal.applyMatrix3(n).normalize();return this.constant=-s.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}}const ui=new Hs,dr=new A;class Ko{constructor(e=new mi,t=new mi,n=new mi,s=new mi,r=new mi,a=new mi){this.planes=[e,t,n,s,r,a]}set(e,t,n,s,r,a){const o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(n),o[3].copy(s),o[4].copy(r),o[5].copy(a),this}copy(e){const t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=On){const n=this.planes,s=e.elements,r=s[0],a=s[1],o=s[2],l=s[3],c=s[4],h=s[5],d=s[6],f=s[7],p=s[8],g=s[9],_=s[10],m=s[11],u=s[12],b=s[13],T=s[14],y=s[15];if(n[0].setComponents(l-r,f-c,m-p,y-u).normalize(),n[1].setComponents(l+r,f+c,m+p,y+u).normalize(),n[2].setComponents(l+a,f+h,m+g,y+b).normalize(),n[3].setComponents(l-a,f-h,m-g,y-b).normalize(),n[4].setComponents(l-o,f-d,m-_,y-T).normalize(),t===On)n[5].setComponents(l+o,f+d,m+_,y+T).normalize();else if(t===zr)n[5].setComponents(o,d,_,T).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),ui.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{const t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),ui.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(ui)}intersectsSprite(e){return ui.center.set(0,0,0),ui.radius=.7071067811865476,ui.applyMatrix4(e.matrixWorld),this.intersectsSphere(ui)}intersectsSphere(e){const t=this.planes,n=e.center,s=-e.radius;for(let r=0;r<6;r++)if(t[r].distanceToPoint(n)<s)return!1;return!0}intersectsBox(e){const t=this.planes;for(let n=0;n<6;n++){const s=t[n];if(dr.x=s.normal.x>0?e.max.x:e.min.x,dr.y=s.normal.y>0?e.max.y:e.min.y,dr.z=s.normal.z>0?e.max.z:e.min.z,s.distanceToPoint(dr)<0)return!1}return!0}containsPoint(e){const t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}}class Vr extends Xn{constructor(e){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new He(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}}const Wr=new A,Xr=new A,Ul=new vt,Es=new Zr,ur=new Hs,Ta=new A,Nl=new A;class th extends It{constructor(e=new Bt,t=new Vr){super(),this.isLine=!0,this.type="Line",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){const e=this.geometry;if(e.index===null){const t=e.attributes.position,n=[0];for(let s=1,r=t.count;s<r;s++)Wr.fromBufferAttribute(t,s-1),Xr.fromBufferAttribute(t,s),n[s]=n[s-1],n[s]+=Wr.distanceTo(Xr);e.setAttribute("lineDistance",new Mt(n,1))}else console.warn("THREE.Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}raycast(e,t){const n=this.geometry,s=this.matrixWorld,r=e.params.Line.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),ur.copy(n.boundingSphere),ur.applyMatrix4(s),ur.radius+=r,e.ray.intersectsSphere(ur)===!1)return;Ul.copy(s).invert(),Es.copy(e.ray).applyMatrix4(Ul);const o=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=o*o,c=this.isLineSegments?2:1,h=n.index,f=n.attributes.position;if(h!==null){const p=Math.max(0,a.start),g=Math.min(h.count,a.start+a.count);for(let _=p,m=g-1;_<m;_+=c){const u=h.getX(_),b=h.getX(_+1),T=fr(this,e,Es,l,u,b);T&&t.push(T)}if(this.isLineLoop){const _=h.getX(g-1),m=h.getX(p),u=fr(this,e,Es,l,_,m);u&&t.push(u)}}else{const p=Math.max(0,a.start),g=Math.min(f.count,a.start+a.count);for(let _=p,m=g-1;_<m;_+=c){const u=fr(this,e,Es,l,_,_+1);u&&t.push(u)}if(this.isLineLoop){const _=fr(this,e,Es,l,g-1,p);_&&t.push(_)}}}updateMorphTargets(){const t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){const s=t[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){const o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}}function fr(i,e,t,n,s,r){const a=i.geometry.attributes.position;if(Wr.fromBufferAttribute(a,s),Xr.fromBufferAttribute(a,r),t.distanceSqToSegment(Wr,Xr,Ta,Nl)>n)return;Ta.applyMatrix4(i.matrixWorld);const l=e.ray.origin.distanceTo(Ta);if(!(l<e.near||l>e.far))return{distance:l,point:Nl.clone().applyMatrix4(i.matrixWorld),index:s,face:null,faceIndex:null,barycoord:null,object:i}}class nh extends Xn{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new He(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}}const Fl=new vt,Po=new Zr,pr=new Hs,mr=new A;class cu extends It{constructor(e=new Bt,t=new nh){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}raycast(e,t){const n=this.geometry,s=this.matrixWorld,r=e.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),pr.copy(n.boundingSphere),pr.applyMatrix4(s),pr.radius+=r,e.ray.intersectsSphere(pr)===!1)return;Fl.copy(s).invert(),Po.copy(e.ray).applyMatrix4(Fl);const o=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=o*o,c=n.index,d=n.attributes.position;if(c!==null){const f=Math.max(0,a.start),p=Math.min(c.count,a.start+a.count);for(let g=f,_=p;g<_;g++){const m=c.getX(g);mr.fromBufferAttribute(d,m),Bl(mr,m,l,s,e,t,this)}}else{const f=Math.max(0,a.start),p=Math.min(d.count,a.start+a.count);for(let g=f,_=p;g<_;g++)mr.fromBufferAttribute(d,g),Bl(mr,g,l,s,e,t,this)}}updateMorphTargets(){const t=this.geometry.morphAttributes,n=Object.keys(t);if(n.length>0){const s=t[n[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=s.length;r<a;r++){const o=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}}function Bl(i,e,t,n,s,r,a){const o=Po.distanceSqToPoint(i);if(o<t){const l=new A;Po.closestPointToPoint(i,l),l.applyMatrix4(n);const c=s.ray.origin.distanceTo(l);if(c<s.near||c>s.far)return;r.push({distance:c,distanceToRay:Math.sqrt(o),point:l,index:e,face:null,faceIndex:null,barycoord:null,object:a})}}class zt extends It{constructor(){super(),this.isGroup=!0,this.type="Group"}}class wi extends Kt{constructor(e,t,n,s,r,a,o,l,c){super(e,t,n,s,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}}class ih extends Kt{constructor(e,t,n,s,r,a,o,l,c,h=ns){if(h!==ns&&h!==ls)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");n===void 0&&h===ns&&(n=Si),n===void 0&&h===ls&&(n=os),super(null,s,r,a,o,l,h,n,c),this.isDepthTexture=!0,this.image={width:e,height:t},this.magFilter=o!==void 0?o:fn,this.minFilter=l!==void 0?l:fn,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.compareFunction=e.compareFunction,this}toJSON(e){const t=super.toJSON(e);return this.compareFunction!==null&&(t.compareFunction=this.compareFunction),t}}class jr extends Bt{constructor(e=1,t=32,n=0,s=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:n,thetaLength:s},t=Math.max(3,t);const r=[],a=[],o=[],l=[],c=new A,h=new Oe;a.push(0,0,0),o.push(0,0,1),l.push(.5,.5);for(let d=0,f=3;d<=t;d++,f+=3){const p=n+d/t*s;c.x=e*Math.cos(p),c.y=e*Math.sin(p),a.push(c.x,c.y,c.z),o.push(0,0,1),h.x=(a[f]/e+1)/2,h.y=(a[f+1]/e+1)/2,l.push(h.x,h.y)}for(let d=1;d<=t;d++)r.push(d,d+1,0);this.setIndex(r),this.setAttribute("position",new Mt(a,3)),this.setAttribute("normal",new Mt(o,3)),this.setAttribute("uv",new Mt(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new jr(e.radius,e.segments,e.thetaStart,e.thetaLength)}}class Mn extends Bt{constructor(e=1,t=1,n=1,s=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:s,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};const c=this;s=Math.floor(s),r=Math.floor(r);const h=[],d=[],f=[],p=[];let g=0;const _=[],m=n/2;let u=0;b(),a===!1&&(e>0&&T(!0),t>0&&T(!1)),this.setIndex(h),this.setAttribute("position",new Mt(d,3)),this.setAttribute("normal",new Mt(f,3)),this.setAttribute("uv",new Mt(p,2));function b(){const y=new A,I=new A;let R=0;const P=(t-e)/n;for(let C=0;C<=r;C++){const M=[],v=C/r,D=v*(t-e)+e;for(let V=0;V<=s;V++){const z=V/s,J=z*l+o,X=Math.sin(J),j=Math.cos(J);I.x=D*X,I.y=-v*n+m,I.z=D*j,d.push(I.x,I.y,I.z),y.set(X,P,j).normalize(),f.push(y.x,y.y,y.z),p.push(z,1-v),M.push(g++)}_.push(M)}for(let C=0;C<s;C++)for(let M=0;M<r;M++){const v=_[M][C],D=_[M+1][C],V=_[M+1][C+1],z=_[M][C+1];(e>0||M!==0)&&(h.push(v,D,z),R+=3),(t>0||M!==r-1)&&(h.push(D,V,z),R+=3)}c.addGroup(u,R,0),u+=R}function T(y){const I=g,R=new Oe,P=new A;let C=0;const M=y===!0?e:t,v=y===!0?1:-1;for(let V=1;V<=s;V++)d.push(0,m*v,0),f.push(0,v,0),p.push(.5,.5),g++;const D=g;for(let V=0;V<=s;V++){const J=V/s*l+o,X=Math.cos(J),j=Math.sin(J);P.x=M*j,P.y=m*v,P.z=M*X,d.push(P.x,P.y,P.z),f.push(0,v,0),R.x=X*.5+.5,R.y=j*.5*v+.5,p.push(R.x,R.y),g++}for(let V=0;V<s;V++){const z=I+V,J=D+V;y===!0?h.push(J,J+1,z):h.push(J+1,J,z),C+=3}c.addGroup(u,C,y===!0?1:2),u+=C}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Mn(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}}class Zo extends Mn{constructor(e=1,t=1,n=32,s=1,r=!1,a=0,o=Math.PI*2){super(0,e,t,n,s,r,a,o),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:n,heightSegments:s,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(e){return new Zo(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}}class jo extends Bt{constructor(e=[],t=[],n=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:n,detail:s};const r=[],a=[];o(s),c(n),h(),this.setAttribute("position",new Mt(r,3)),this.setAttribute("normal",new Mt(r.slice(),3)),this.setAttribute("uv",new Mt(a,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function o(b){const T=new A,y=new A,I=new A;for(let R=0;R<t.length;R+=3)p(t[R+0],T),p(t[R+1],y),p(t[R+2],I),l(T,y,I,b)}function l(b,T,y,I){const R=I+1,P=[];for(let C=0;C<=R;C++){P[C]=[];const M=b.clone().lerp(y,C/R),v=T.clone().lerp(y,C/R),D=R-C;for(let V=0;V<=D;V++)V===0&&C===R?P[C][V]=M:P[C][V]=M.clone().lerp(v,V/D)}for(let C=0;C<R;C++)for(let M=0;M<2*(R-C)-1;M++){const v=Math.floor(M/2);M%2===0?(f(P[C][v+1]),f(P[C+1][v]),f(P[C][v])):(f(P[C][v+1]),f(P[C+1][v+1]),f(P[C+1][v]))}}function c(b){const T=new A;for(let y=0;y<r.length;y+=3)T.x=r[y+0],T.y=r[y+1],T.z=r[y+2],T.normalize().multiplyScalar(b),r[y+0]=T.x,r[y+1]=T.y,r[y+2]=T.z}function h(){const b=new A;for(let T=0;T<r.length;T+=3){b.x=r[T+0],b.y=r[T+1],b.z=r[T+2];const y=m(b)/2/Math.PI+.5,I=u(b)/Math.PI+.5;a.push(y,1-I)}g(),d()}function d(){for(let b=0;b<a.length;b+=6){const T=a[b+0],y=a[b+2],I=a[b+4],R=Math.max(T,y,I),P=Math.min(T,y,I);R>.9&&P<.1&&(T<.2&&(a[b+0]+=1),y<.2&&(a[b+2]+=1),I<.2&&(a[b+4]+=1))}}function f(b){r.push(b.x,b.y,b.z)}function p(b,T){const y=b*3;T.x=e[y+0],T.y=e[y+1],T.z=e[y+2]}function g(){const b=new A,T=new A,y=new A,I=new A,R=new Oe,P=new Oe,C=new Oe;for(let M=0,v=0;M<r.length;M+=9,v+=6){b.set(r[M+0],r[M+1],r[M+2]),T.set(r[M+3],r[M+4],r[M+5]),y.set(r[M+6],r[M+7],r[M+8]),R.set(a[v+0],a[v+1]),P.set(a[v+2],a[v+3]),C.set(a[v+4],a[v+5]),I.copy(b).add(T).add(y).divideScalar(3);const D=m(I);_(R,v+0,b,D),_(P,v+2,T,D),_(C,v+4,y,D)}}function _(b,T,y,I){I<0&&b.x===1&&(a[T]=b.x-1),y.x===0&&y.z===0&&(a[T]=I/2/Math.PI+.5)}function m(b){return Math.atan2(b.z,-b.x)}function u(b){return Math.atan2(-b.y,Math.sqrt(b.x*b.x+b.z*b.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new jo(e.vertices,e.indices,e.radius,e.details)}}class Jr extends jo{constructor(e=1,t=0){const n=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],s=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(n,s,e,t),this.type="OctahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new Jr(e.radius,e.detail)}}class jt extends Bt{constructor(e=1,t=1,n=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:n,heightSegments:s};const r=e/2,a=t/2,o=Math.floor(n),l=Math.floor(s),c=o+1,h=l+1,d=e/o,f=t/l,p=[],g=[],_=[],m=[];for(let u=0;u<h;u++){const b=u*f-a;for(let T=0;T<c;T++){const y=T*d-r;g.push(y,-b,0),_.push(0,0,1),m.push(T/o),m.push(1-u/l)}}for(let u=0;u<l;u++)for(let b=0;b<o;b++){const T=b+c*u,y=b+c*(u+1),I=b+1+c*(u+1),R=b+1+c*u;p.push(T,y,R),p.push(y,I,R)}this.setIndex(p),this.setAttribute("position",new Mt(g,3)),this.setAttribute("normal",new Mt(_,3)),this.setAttribute("uv",new Mt(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new jt(e.width,e.height,e.widthSegments,e.heightSegments)}}class Vs extends Bt{constructor(e=.5,t=1,n=32,s=1,r=0,a=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:e,outerRadius:t,thetaSegments:n,phiSegments:s,thetaStart:r,thetaLength:a},n=Math.max(3,n),s=Math.max(1,s);const o=[],l=[],c=[],h=[];let d=e;const f=(t-e)/s,p=new A,g=new Oe;for(let _=0;_<=s;_++){for(let m=0;m<=n;m++){const u=r+m/n*a;p.x=d*Math.cos(u),p.y=d*Math.sin(u),l.push(p.x,p.y,p.z),c.push(0,0,1),g.x=(p.x/t+1)/2,g.y=(p.y/t+1)/2,h.push(g.x,g.y)}d+=f}for(let _=0;_<s;_++){const m=_*(n+1);for(let u=0;u<n;u++){const b=u+m,T=b,y=b+n+1,I=b+n+2,R=b+1;o.push(T,y,R),o.push(y,I,R)}}this.setIndex(o),this.setAttribute("position",new Mt(l,3)),this.setAttribute("normal",new Mt(c,3)),this.setAttribute("uv",new Mt(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Vs(e.innerRadius,e.outerRadius,e.thetaSegments,e.phiSegments,e.thetaStart,e.thetaLength)}}class wn extends Bt{constructor(e=1,t=32,n=16,s=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:s,phiLength:r,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));const l=Math.min(a+o,Math.PI);let c=0;const h=[],d=new A,f=new A,p=[],g=[],_=[],m=[];for(let u=0;u<=n;u++){const b=[],T=u/n;let y=0;u===0&&a===0?y=.5/t:u===n&&l===Math.PI&&(y=-.5/t);for(let I=0;I<=t;I++){const R=I/t;d.x=-e*Math.cos(s+R*r)*Math.sin(a+T*o),d.y=e*Math.cos(a+T*o),d.z=e*Math.sin(s+R*r)*Math.sin(a+T*o),g.push(d.x,d.y,d.z),f.copy(d).normalize(),_.push(f.x,f.y,f.z),m.push(R+y,1-T),b.push(c++)}h.push(b)}for(let u=0;u<n;u++)for(let b=0;b<t;b++){const T=h[u][b+1],y=h[u][b],I=h[u+1][b],R=h[u+1][b+1];(u!==0||a>0)&&p.push(T,y,R),(u!==n-1||l<Math.PI)&&p.push(y,I,R)}this.setIndex(p),this.setAttribute("position",new Mt(g,3)),this.setAttribute("normal",new Mt(_,3)),this.setAttribute("uv",new Mt(m,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new wn(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}}class Jo extends Bt{constructor(e=1,t=.4,n=12,s=48,r=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:n,tubularSegments:s,arc:r},n=Math.floor(n),s=Math.floor(s);const a=[],o=[],l=[],c=[],h=new A,d=new A,f=new A;for(let p=0;p<=n;p++)for(let g=0;g<=s;g++){const _=g/s*r,m=p/n*Math.PI*2;d.x=(e+t*Math.cos(m))*Math.cos(_),d.y=(e+t*Math.cos(m))*Math.sin(_),d.z=t*Math.sin(m),o.push(d.x,d.y,d.z),h.x=e*Math.cos(_),h.y=e*Math.sin(_),f.subVectors(d,h).normalize(),l.push(f.x,f.y,f.z),c.push(g/s),c.push(p/n)}for(let p=1;p<=n;p++)for(let g=1;g<=s;g++){const _=(s+1)*p+g-1,m=(s+1)*(p-1)+g-1,u=(s+1)*(p-1)+g,b=(s+1)*p+g;a.push(_,m,b),a.push(m,u,b)}this.setIndex(a),this.setAttribute("position",new Mt(o,3)),this.setAttribute("normal",new Mt(l,3)),this.setAttribute("uv",new Mt(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new Jo(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc)}}class Qe extends Xn{constructor(e){super(),this.isMeshPhongMaterial=!0,this.type="MeshPhongMaterial",this.color=new He(16777215),this.specular=new He(1118481),this.shininess=30,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new He(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Xo,this.normalScale=new Oe(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Sn,this.combine=Yr,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.specular.copy(e.specular),this.shininess=e.shininess,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}}class bi extends Xn{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new He(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new He(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Xo,this.normalScale=new Oe(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Sn,this.combine=Yr,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}}class hu extends Xn{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=ad,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}}class du extends Xn{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}}class Qo extends It{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new He(e),this.intensity=t}dispose(){}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){const t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,this.groundColor!==void 0&&(t.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(t.object.distance=this.distance),this.angle!==void 0&&(t.object.angle=this.angle),this.decay!==void 0&&(t.object.decay=this.decay),this.penumbra!==void 0&&(t.object.penumbra=this.penumbra),this.shadow!==void 0&&(t.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(t.object.target=this.target.uuid),t}}class uu extends Qo{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(It.DEFAULT_UP),this.updateMatrix(),this.groundColor=new He(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}}const wa=new vt,Ol=new A,kl=new A;class sh{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Oe(512,512),this.map=null,this.mapPass=null,this.matrix=new vt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Ko,this._frameExtents=new Oe(1,1),this._viewportCount=1,this._viewports=[new mt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){const t=this.camera,n=this.matrix;Ol.setFromMatrixPosition(e.matrixWorld),t.position.copy(Ol),kl.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(kl),t.updateMatrixWorld(),wa.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this._frustum.setFromProjectionMatrix(wa),n.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),n.multiply(wa)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){const e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}}const zl=new vt,bs=new A,Aa=new A;class fu extends sh{constructor(){super(new nn(90,1,.5,500)),this.isPointLightShadow=!0,this._frameExtents=new Oe(4,2),this._viewportCount=6,this._viewports=[new mt(2,1,1,1),new mt(0,1,1,1),new mt(3,1,1,1),new mt(1,1,1,1),new mt(3,0,1,1),new mt(1,0,1,1)],this._cubeDirections=[new A(1,0,0),new A(-1,0,0),new A(0,0,1),new A(0,0,-1),new A(0,1,0),new A(0,-1,0)],this._cubeUps=[new A(0,1,0),new A(0,1,0),new A(0,1,0),new A(0,1,0),new A(0,0,1),new A(0,0,-1)]}updateMatrices(e,t=0){const n=this.camera,s=this.matrix,r=e.distance||n.far;r!==n.far&&(n.far=r,n.updateProjectionMatrix()),bs.setFromMatrixPosition(e.matrixWorld),n.position.copy(bs),Aa.copy(n.position),Aa.add(this._cubeDirections[t]),n.up.copy(this._cubeUps[t]),n.lookAt(Aa),n.updateMatrixWorld(),s.makeTranslation(-bs.x,-bs.y,-bs.z),zl.multiplyMatrices(n.projectionMatrix,n.matrixWorldInverse),this._frustum.setFromProjectionMatrix(zl)}}class rh extends Qo{constructor(e,t,n=0,s=2){super(e,t),this.isPointLight=!0,this.type="PointLight",this.distance=n,this.decay=s,this.shadow=new fu}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}}class ah extends jc{constructor(e=-1,t=1,n=1,s=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=s,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,s,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=s,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,s=(this.top+this.bottom)/2;let r=n-e,a=n+e,o=s+t,l=s-t;if(this.view!==null&&this.view.enabled){const c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){const t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}}class pu extends sh{constructor(){super(new ah(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}}class Gl extends Qo{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(It.DEFAULT_UP),this.updateMatrix(),this.target=new It,this.shadow=new pu}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}}class mu extends nn{constructor(e=[]){super(),this.isArrayCamera=!0,this.cameras=e}}const Hl=new vt;class gu{constructor(e,t,n=0,s=1/0){this.ray=new Zr(e,t),this.near=n,this.far=s,this.camera=null,this.layers=new $o,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,(t.near+t.far)/(t.near-t.far)).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):console.error("THREE.Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return Hl.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(Hl),this}intersectObject(e,t=!0,n=[]){return Lo(e,this,n,t),n.sort(Vl),n}intersectObjects(e,t=!0,n=[]){for(let s=0,r=e.length;s<r;s++)Lo(e[s],this,n,t);return n.sort(Vl),n}}function Vl(i,e){return i.distance-e.distance}function Lo(i,e,t,n){let s=!0;if(i.layers.test(e.layers)&&i.raycast(e,t)===!1&&(s=!1),s===!0&&n===!0){const r=i.children;for(let a=0,o=r.length;a<o;a++)Lo(r[a],e,t,!0)}}function Wl(i,e,t,n){const s=_u(n);switch(t){case Fc:return i*e;case Oc:return i*e;case kc:return i*e*2;case zc:return i*e/s.components*s.byteLength;case Ho:return i*e/s.components*s.byteLength;case Gc:return i*e*2/s.components*s.byteLength;case Vo:return i*e*2/s.components*s.byteLength;case Bc:return i*e*3/s.components*s.byteLength;case yn:return i*e*4/s.components*s.byteLength;case Wo:return i*e*4/s.components*s.byteLength;case Ar:case Rr:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case Cr:case Pr:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case io:case ro:return Math.max(i,16)*Math.max(e,8)/4;case no:case so:return Math.max(i,8)*Math.max(e,8)/2;case ao:case oo:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*8;case lo:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case co:return Math.floor((i+3)/4)*Math.floor((e+3)/4)*16;case ho:return Math.floor((i+4)/5)*Math.floor((e+3)/4)*16;case uo:return Math.floor((i+4)/5)*Math.floor((e+4)/5)*16;case fo:return Math.floor((i+5)/6)*Math.floor((e+4)/5)*16;case po:return Math.floor((i+5)/6)*Math.floor((e+5)/6)*16;case mo:return Math.floor((i+7)/8)*Math.floor((e+4)/5)*16;case go:return Math.floor((i+7)/8)*Math.floor((e+5)/6)*16;case _o:return Math.floor((i+7)/8)*Math.floor((e+7)/8)*16;case vo:return Math.floor((i+9)/10)*Math.floor((e+4)/5)*16;case xo:return Math.floor((i+9)/10)*Math.floor((e+5)/6)*16;case yo:return Math.floor((i+9)/10)*Math.floor((e+7)/8)*16;case Mo:return Math.floor((i+9)/10)*Math.floor((e+9)/10)*16;case So:return Math.floor((i+11)/12)*Math.floor((e+9)/10)*16;case Eo:return Math.floor((i+11)/12)*Math.floor((e+11)/12)*16;case Lr:case bo:case To:return Math.ceil(i/4)*Math.ceil(e/4)*16;case Hc:case wo:return Math.ceil(i/4)*Math.ceil(e/4)*8;case Ao:case Ro:return Math.ceil(i/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function _u(i){switch(i){case Hn:case Dc:return{byteLength:1,components:1};case Bs:case Uc:case ks:return{byteLength:2,components:1};case zo:case Go:return{byteLength:2,components:4};case Si:case ko:case Bn:return{byteLength:4,components:1};case Nc:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${i}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:Oo}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__=Oo);/**
 * @license
 * Copyright 2010-2024 Three.js Authors
 * SPDX-License-Identifier: MIT
 */function oh(){let i=null,e=!1,t=null,n=null;function s(r,a){t(r,a),n=i.requestAnimationFrame(s)}return{start:function(){e!==!0&&t!==null&&(n=i.requestAnimationFrame(s),e=!0)},stop:function(){i.cancelAnimationFrame(n),e=!1},setAnimationLoop:function(r){t=r},setContext:function(r){i=r}}}function vu(i){const e=new WeakMap;function t(o,l){const c=o.array,h=o.usage,d=c.byteLength,f=i.createBuffer();i.bindBuffer(l,f),i.bufferData(l,c,h),o.onUploadCallback();let p;if(c instanceof Float32Array)p=i.FLOAT;else if(c instanceof Uint16Array)o.isFloat16BufferAttribute?p=i.HALF_FLOAT:p=i.UNSIGNED_SHORT;else if(c instanceof Int16Array)p=i.SHORT;else if(c instanceof Uint32Array)p=i.UNSIGNED_INT;else if(c instanceof Int32Array)p=i.INT;else if(c instanceof Int8Array)p=i.BYTE;else if(c instanceof Uint8Array)p=i.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)p=i.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:f,type:p,bytesPerElement:c.BYTES_PER_ELEMENT,version:o.version,size:d}}function n(o,l,c){const h=l.array,d=l.updateRanges;if(i.bindBuffer(c,o),d.length===0)i.bufferSubData(c,0,h);else{d.sort((p,g)=>p.start-g.start);let f=0;for(let p=1;p<d.length;p++){const g=d[f],_=d[p];_.start<=g.start+g.count+1?g.count=Math.max(g.count,_.start+_.count-g.start):(++f,d[f]=_)}d.length=f+1;for(let p=0,g=d.length;p<g;p++){const _=d[p];i.bufferSubData(c,_.start*h.BYTES_PER_ELEMENT,h,_.start,_.count)}l.clearUpdateRanges()}l.onUploadCallback()}function s(o){return o.isInterleavedBufferAttribute&&(o=o.data),e.get(o)}function r(o){o.isInterleavedBufferAttribute&&(o=o.data);const l=e.get(o);l&&(i.deleteBuffer(l.buffer),e.delete(o))}function a(o,l){if(o.isInterleavedBufferAttribute&&(o=o.data),o.isGLBufferAttribute){const h=e.get(o);(!h||h.version<o.version)&&e.set(o,{buffer:o.buffer,type:o.type,bytesPerElement:o.elementSize,version:o.version});return}const c=e.get(o);if(c===void 0)e.set(o,t(o,l));else if(c.version<o.version){if(c.size!==o.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");n(c.buffer,o,l),c.version=o.version}}return{get:s,remove:r,update:a}}var xu=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,yu=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Mu=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Su=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Eu=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,bu=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Tu=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,wu=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Au=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,Ru=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Cu=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Pu=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Lu=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Iu=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Du=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,Uu=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Nu=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Fu=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,Bu=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Ou=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,ku=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,zu=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,Gu=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,Hu=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,Vu=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,Wu=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,Xu=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,qu=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,$u=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,Yu=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Ku="gl_FragColor = linearToOutputTexel( gl_FragColor );",Zu=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,ju=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,Ju=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,Qu=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,ef=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,tf=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,nf=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,sf=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,rf=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,af=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,of=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,lf=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,cf=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,hf=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,df=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,uf=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,ff=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,pf=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,mf=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,gf=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,_f=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,vf=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,xf=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,yf=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,Mf=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Sf=`#if defined( USE_LOGDEPTHBUF )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Ef=`#if defined( USE_LOGDEPTHBUF )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,bf=`#ifdef USE_LOGDEPTHBUF
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Tf=`#ifdef USE_LOGDEPTHBUF
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,wf=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Af=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Rf=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Cf=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Pf=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Lf=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,If=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Df=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Uf=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Nf=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Ff=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Bf=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,Of=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,kf=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,zf=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Gf=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,Hf=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,Vf=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Wf=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,Xf=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,qf=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,$f=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,Yf=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,Kf=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,Zf=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,jf=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,Jf=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,Qf=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,ep=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,tp=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow (sampler2D shadow, vec2 uv, float compare ){
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		float hard_shadow = step( compare , distribution.x );
		if (hard_shadow != 1.0 ) {
			float distance = compare - distribution.x ;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,np=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,ip=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,sp=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,rp=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,ap=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,op=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,lp=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,cp=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,hp=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,dp=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,up=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,fp=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,pp=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,mp=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,gp=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,_p=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,vp=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`;const xp=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,yp=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Mp=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Sp=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Ep=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,bp=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Tp=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,wp=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Ap=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Rp=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,Cp=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Pp=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Lp=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Ip=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Dp=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Up=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Np=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Fp=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Bp=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,Op=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,kp=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,zp=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,Gp=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Hp=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Vp=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,Wp=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Xp=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,qp=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,$p=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,Yp=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Kp=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Zp=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,jp=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Jp=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,We={alphahash_fragment:xu,alphahash_pars_fragment:yu,alphamap_fragment:Mu,alphamap_pars_fragment:Su,alphatest_fragment:Eu,alphatest_pars_fragment:bu,aomap_fragment:Tu,aomap_pars_fragment:wu,batching_pars_vertex:Au,batching_vertex:Ru,begin_vertex:Cu,beginnormal_vertex:Pu,bsdfs:Lu,iridescence_fragment:Iu,bumpmap_pars_fragment:Du,clipping_planes_fragment:Uu,clipping_planes_pars_fragment:Nu,clipping_planes_pars_vertex:Fu,clipping_planes_vertex:Bu,color_fragment:Ou,color_pars_fragment:ku,color_pars_vertex:zu,color_vertex:Gu,common:Hu,cube_uv_reflection_fragment:Vu,defaultnormal_vertex:Wu,displacementmap_pars_vertex:Xu,displacementmap_vertex:qu,emissivemap_fragment:$u,emissivemap_pars_fragment:Yu,colorspace_fragment:Ku,colorspace_pars_fragment:Zu,envmap_fragment:ju,envmap_common_pars_fragment:Ju,envmap_pars_fragment:Qu,envmap_pars_vertex:ef,envmap_physical_pars_fragment:uf,envmap_vertex:tf,fog_vertex:nf,fog_pars_vertex:sf,fog_fragment:rf,fog_pars_fragment:af,gradientmap_pars_fragment:of,lightmap_pars_fragment:lf,lights_lambert_fragment:cf,lights_lambert_pars_fragment:hf,lights_pars_begin:df,lights_toon_fragment:ff,lights_toon_pars_fragment:pf,lights_phong_fragment:mf,lights_phong_pars_fragment:gf,lights_physical_fragment:_f,lights_physical_pars_fragment:vf,lights_fragment_begin:xf,lights_fragment_maps:yf,lights_fragment_end:Mf,logdepthbuf_fragment:Sf,logdepthbuf_pars_fragment:Ef,logdepthbuf_pars_vertex:bf,logdepthbuf_vertex:Tf,map_fragment:wf,map_pars_fragment:Af,map_particle_fragment:Rf,map_particle_pars_fragment:Cf,metalnessmap_fragment:Pf,metalnessmap_pars_fragment:Lf,morphinstance_vertex:If,morphcolor_vertex:Df,morphnormal_vertex:Uf,morphtarget_pars_vertex:Nf,morphtarget_vertex:Ff,normal_fragment_begin:Bf,normal_fragment_maps:Of,normal_pars_fragment:kf,normal_pars_vertex:zf,normal_vertex:Gf,normalmap_pars_fragment:Hf,clearcoat_normal_fragment_begin:Vf,clearcoat_normal_fragment_maps:Wf,clearcoat_pars_fragment:Xf,iridescence_pars_fragment:qf,opaque_fragment:$f,packing:Yf,premultiplied_alpha_fragment:Kf,project_vertex:Zf,dithering_fragment:jf,dithering_pars_fragment:Jf,roughnessmap_fragment:Qf,roughnessmap_pars_fragment:ep,shadowmap_pars_fragment:tp,shadowmap_pars_vertex:np,shadowmap_vertex:ip,shadowmask_pars_fragment:sp,skinbase_vertex:rp,skinning_pars_vertex:ap,skinning_vertex:op,skinnormal_vertex:lp,specularmap_fragment:cp,specularmap_pars_fragment:hp,tonemapping_fragment:dp,tonemapping_pars_fragment:up,transmission_fragment:fp,transmission_pars_fragment:pp,uv_pars_fragment:mp,uv_pars_vertex:gp,uv_vertex:_p,worldpos_vertex:vp,background_vert:xp,background_frag:yp,backgroundCube_vert:Mp,backgroundCube_frag:Sp,cube_vert:Ep,cube_frag:bp,depth_vert:Tp,depth_frag:wp,distanceRGBA_vert:Ap,distanceRGBA_frag:Rp,equirect_vert:Cp,equirect_frag:Pp,linedashed_vert:Lp,linedashed_frag:Ip,meshbasic_vert:Dp,meshbasic_frag:Up,meshlambert_vert:Np,meshlambert_frag:Fp,meshmatcap_vert:Bp,meshmatcap_frag:Op,meshnormal_vert:kp,meshnormal_frag:zp,meshphong_vert:Gp,meshphong_frag:Hp,meshphysical_vert:Vp,meshphysical_frag:Wp,meshtoon_vert:Xp,meshtoon_frag:qp,points_vert:$p,points_frag:Yp,shadow_vert:Kp,shadow_frag:Zp,sprite_vert:jp,sprite_frag:Jp},he={common:{diffuse:{value:new He(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ge},alphaMap:{value:null},alphaMapTransform:{value:new Ge},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ge}},envmap:{envMap:{value:null},envMapRotation:{value:new Ge},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ge}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ge}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ge},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ge},normalScale:{value:new Oe(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ge},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ge}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ge}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ge}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new He(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new He(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ge},alphaTest:{value:0},uvTransform:{value:new Ge}},sprite:{diffuse:{value:new He(16777215)},opacity:{value:1},center:{value:new Oe(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ge},alphaMap:{value:null},alphaMapTransform:{value:new Ge},alphaTest:{value:0}}},bn={basic:{uniforms:$t([he.common,he.specularmap,he.envmap,he.aomap,he.lightmap,he.fog]),vertexShader:We.meshbasic_vert,fragmentShader:We.meshbasic_frag},lambert:{uniforms:$t([he.common,he.specularmap,he.envmap,he.aomap,he.lightmap,he.emissivemap,he.bumpmap,he.normalmap,he.displacementmap,he.fog,he.lights,{emissive:{value:new He(0)}}]),vertexShader:We.meshlambert_vert,fragmentShader:We.meshlambert_frag},phong:{uniforms:$t([he.common,he.specularmap,he.envmap,he.aomap,he.lightmap,he.emissivemap,he.bumpmap,he.normalmap,he.displacementmap,he.fog,he.lights,{emissive:{value:new He(0)},specular:{value:new He(1118481)},shininess:{value:30}}]),vertexShader:We.meshphong_vert,fragmentShader:We.meshphong_frag},standard:{uniforms:$t([he.common,he.envmap,he.aomap,he.lightmap,he.emissivemap,he.bumpmap,he.normalmap,he.displacementmap,he.roughnessmap,he.metalnessmap,he.fog,he.lights,{emissive:{value:new He(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:We.meshphysical_vert,fragmentShader:We.meshphysical_frag},toon:{uniforms:$t([he.common,he.aomap,he.lightmap,he.emissivemap,he.bumpmap,he.normalmap,he.displacementmap,he.gradientmap,he.fog,he.lights,{emissive:{value:new He(0)}}]),vertexShader:We.meshtoon_vert,fragmentShader:We.meshtoon_frag},matcap:{uniforms:$t([he.common,he.bumpmap,he.normalmap,he.displacementmap,he.fog,{matcap:{value:null}}]),vertexShader:We.meshmatcap_vert,fragmentShader:We.meshmatcap_frag},points:{uniforms:$t([he.points,he.fog]),vertexShader:We.points_vert,fragmentShader:We.points_frag},dashed:{uniforms:$t([he.common,he.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:We.linedashed_vert,fragmentShader:We.linedashed_frag},depth:{uniforms:$t([he.common,he.displacementmap]),vertexShader:We.depth_vert,fragmentShader:We.depth_frag},normal:{uniforms:$t([he.common,he.bumpmap,he.normalmap,he.displacementmap,{opacity:{value:1}}]),vertexShader:We.meshnormal_vert,fragmentShader:We.meshnormal_frag},sprite:{uniforms:$t([he.sprite,he.fog]),vertexShader:We.sprite_vert,fragmentShader:We.sprite_frag},background:{uniforms:{uvTransform:{value:new Ge},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:We.background_vert,fragmentShader:We.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ge}},vertexShader:We.backgroundCube_vert,fragmentShader:We.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:We.cube_vert,fragmentShader:We.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:We.equirect_vert,fragmentShader:We.equirect_frag},distanceRGBA:{uniforms:$t([he.common,he.displacementmap,{referencePosition:{value:new A},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:We.distanceRGBA_vert,fragmentShader:We.distanceRGBA_frag},shadow:{uniforms:$t([he.lights,he.fog,{color:{value:new He(0)},opacity:{value:1}}]),vertexShader:We.shadow_vert,fragmentShader:We.shadow_frag}};bn.physical={uniforms:$t([bn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ge},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ge},clearcoatNormalScale:{value:new Oe(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ge},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ge},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ge},sheen:{value:0},sheenColor:{value:new He(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ge},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ge},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ge},transmissionSamplerSize:{value:new Oe},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ge},attenuationDistance:{value:0},attenuationColor:{value:new He(0)},specularColor:{value:new He(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ge},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ge},anisotropyVector:{value:new Oe},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ge}}]),vertexShader:We.meshphysical_vert,fragmentShader:We.meshphysical_frag};const gr={r:0,b:0,g:0},fi=new Sn,Qp=new vt;function em(i,e,t,n,s,r,a){const o=new He(0);let l=r===!0?0:1,c,h,d=null,f=0,p=null;function g(T){let y=T.isScene===!0?T.background:null;return y&&y.isTexture&&(y=(T.backgroundBlurriness>0?t:e).get(y)),y}function _(T){let y=!1;const I=g(T);I===null?u(o,l):I&&I.isColor&&(u(I,1),y=!0);const R=i.xr.getEnvironmentBlendMode();R==="additive"?n.buffers.color.setClear(0,0,0,1,a):R==="alpha-blend"&&n.buffers.color.setClear(0,0,0,0,a),(i.autoClear||y)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),i.clear(i.autoClearColor,i.autoClearDepth,i.autoClearStencil))}function m(T,y){const I=g(y);I&&(I.isCubeTexture||I.mapping===Kr)?(h===void 0&&(h=new ue(new ct(1,1,1),new ai({name:"BackgroundCubeMaterial",uniforms:hs(bn.backgroundCube.uniforms),vertexShader:bn.backgroundCube.vertexShader,fragmentShader:bn.backgroundCube.fragmentShader,side:Yt,depthTest:!1,depthWrite:!1,fog:!1})),h.geometry.deleteAttribute("normal"),h.geometry.deleteAttribute("uv"),h.onBeforeRender=function(R,P,C){this.matrixWorld.copyPosition(C.matrixWorld)},Object.defineProperty(h.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),s.update(h)),fi.copy(y.backgroundRotation),fi.x*=-1,fi.y*=-1,fi.z*=-1,I.isCubeTexture&&I.isRenderTargetTexture===!1&&(fi.y*=-1,fi.z*=-1),h.material.uniforms.envMap.value=I,h.material.uniforms.flipEnvMap.value=I.isCubeTexture&&I.isRenderTargetTexture===!1?-1:1,h.material.uniforms.backgroundBlurriness.value=y.backgroundBlurriness,h.material.uniforms.backgroundIntensity.value=y.backgroundIntensity,h.material.uniforms.backgroundRotation.value.setFromMatrix4(Qp.makeRotationFromEuler(fi)),h.material.toneMapped=at.getTransfer(I.colorSpace)!==pt,(d!==I||f!==I.version||p!==i.toneMapping)&&(h.material.needsUpdate=!0,d=I,f=I.version,p=i.toneMapping),h.layers.enableAll(),T.unshift(h,h.geometry,h.material,0,0,null)):I&&I.isTexture&&(c===void 0&&(c=new ue(new jt(2,2),new ai({name:"BackgroundMaterial",uniforms:hs(bn.background.uniforms),vertexShader:bn.background.vertexShader,fragmentShader:bn.background.fragmentShader,side:ri,depthTest:!1,depthWrite:!1,fog:!1})),c.geometry.deleteAttribute("normal"),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),s.update(c)),c.material.uniforms.t2D.value=I,c.material.uniforms.backgroundIntensity.value=y.backgroundIntensity,c.material.toneMapped=at.getTransfer(I.colorSpace)!==pt,I.matrixAutoUpdate===!0&&I.updateMatrix(),c.material.uniforms.uvTransform.value.copy(I.matrix),(d!==I||f!==I.version||p!==i.toneMapping)&&(c.material.needsUpdate=!0,d=I,f=I.version,p=i.toneMapping),c.layers.enableAll(),T.unshift(c,c.geometry,c.material,0,0,null))}function u(T,y){T.getRGB(gr,Zc(i)),n.buffers.color.setClear(gr.r,gr.g,gr.b,y,a)}function b(){h!==void 0&&(h.geometry.dispose(),h.material.dispose()),c!==void 0&&(c.geometry.dispose(),c.material.dispose())}return{getClearColor:function(){return o},setClearColor:function(T,y=1){o.set(T),l=y,u(o,l)},getClearAlpha:function(){return l},setClearAlpha:function(T){l=T,u(o,l)},render:_,addToRenderList:m,dispose:b}}function tm(i,e){const t=i.getParameter(i.MAX_VERTEX_ATTRIBS),n={},s=f(null);let r=s,a=!1;function o(v,D,V,z,J){let X=!1;const j=d(z,V,D);r!==j&&(r=j,c(r.object)),X=p(v,z,V,J),X&&g(v,z,V,J),J!==null&&e.update(J,i.ELEMENT_ARRAY_BUFFER),(X||a)&&(a=!1,y(v,D,V,z),J!==null&&i.bindBuffer(i.ELEMENT_ARRAY_BUFFER,e.get(J).buffer))}function l(){return i.createVertexArray()}function c(v){return i.bindVertexArray(v)}function h(v){return i.deleteVertexArray(v)}function d(v,D,V){const z=V.wireframe===!0;let J=n[v.id];J===void 0&&(J={},n[v.id]=J);let X=J[D.id];X===void 0&&(X={},J[D.id]=X);let j=X[z];return j===void 0&&(j=f(l()),X[z]=j),j}function f(v){const D=[],V=[],z=[];for(let J=0;J<t;J++)D[J]=0,V[J]=0,z[J]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:D,enabledAttributes:V,attributeDivisors:z,object:v,attributes:{},index:null}}function p(v,D,V,z){const J=r.attributes,X=D.attributes;let j=0;const ie=V.getAttributes();for(const $ in ie)if(ie[$].location>=0){const U=J[$];let Y=X[$];if(Y===void 0&&($==="instanceMatrix"&&v.instanceMatrix&&(Y=v.instanceMatrix),$==="instanceColor"&&v.instanceColor&&(Y=v.instanceColor)),U===void 0||U.attribute!==Y||Y&&U.data!==Y.data)return!0;j++}return r.attributesNum!==j||r.index!==z}function g(v,D,V,z){const J={},X=D.attributes;let j=0;const ie=V.getAttributes();for(const $ in ie)if(ie[$].location>=0){let U=X[$];U===void 0&&($==="instanceMatrix"&&v.instanceMatrix&&(U=v.instanceMatrix),$==="instanceColor"&&v.instanceColor&&(U=v.instanceColor));const Y={};Y.attribute=U,U&&U.data&&(Y.data=U.data),J[$]=Y,j++}r.attributes=J,r.attributesNum=j,r.index=z}function _(){const v=r.newAttributes;for(let D=0,V=v.length;D<V;D++)v[D]=0}function m(v){u(v,0)}function u(v,D){const V=r.newAttributes,z=r.enabledAttributes,J=r.attributeDivisors;V[v]=1,z[v]===0&&(i.enableVertexAttribArray(v),z[v]=1),J[v]!==D&&(i.vertexAttribDivisor(v,D),J[v]=D)}function b(){const v=r.newAttributes,D=r.enabledAttributes;for(let V=0,z=D.length;V<z;V++)D[V]!==v[V]&&(i.disableVertexAttribArray(V),D[V]=0)}function T(v,D,V,z,J,X,j){j===!0?i.vertexAttribIPointer(v,D,V,J,X):i.vertexAttribPointer(v,D,V,z,J,X)}function y(v,D,V,z){_();const J=z.attributes,X=V.getAttributes(),j=D.defaultAttributeValues;for(const ie in X){const $=X[ie];if($.location>=0){let le=J[ie];if(le===void 0&&(ie==="instanceMatrix"&&v.instanceMatrix&&(le=v.instanceMatrix),ie==="instanceColor"&&v.instanceColor&&(le=v.instanceColor)),le!==void 0){const U=le.normalized,Y=le.itemSize,q=e.get(le);if(q===void 0)continue;const be=q.buffer,G=q.type,ne=q.bytesPerElement,ce=G===i.INT||G===i.UNSIGNED_INT||le.gpuType===ko;if(le.isInterleavedBufferAttribute){const de=le.data,Le=de.stride,Ne=le.offset;if(de.isInstancedInterleavedBuffer){for(let Xe=0;Xe<$.locationSize;Xe++)u($.location+Xe,de.meshPerAttribute);v.isInstancedMesh!==!0&&z._maxInstanceCount===void 0&&(z._maxInstanceCount=de.meshPerAttribute*de.count)}else for(let Xe=0;Xe<$.locationSize;Xe++)m($.location+Xe);i.bindBuffer(i.ARRAY_BUFFER,be);for(let Xe=0;Xe<$.locationSize;Xe++)T($.location+Xe,Y/$.locationSize,G,U,Le*ne,(Ne+Y/$.locationSize*Xe)*ne,ce)}else{if(le.isInstancedBufferAttribute){for(let de=0;de<$.locationSize;de++)u($.location+de,le.meshPerAttribute);v.isInstancedMesh!==!0&&z._maxInstanceCount===void 0&&(z._maxInstanceCount=le.meshPerAttribute*le.count)}else for(let de=0;de<$.locationSize;de++)m($.location+de);i.bindBuffer(i.ARRAY_BUFFER,be);for(let de=0;de<$.locationSize;de++)T($.location+de,Y/$.locationSize,G,U,Y*ne,Y/$.locationSize*de*ne,ce)}}else if(j!==void 0){const U=j[ie];if(U!==void 0)switch(U.length){case 2:i.vertexAttrib2fv($.location,U);break;case 3:i.vertexAttrib3fv($.location,U);break;case 4:i.vertexAttrib4fv($.location,U);break;default:i.vertexAttrib1fv($.location,U)}}}}b()}function I(){C();for(const v in n){const D=n[v];for(const V in D){const z=D[V];for(const J in z)h(z[J].object),delete z[J];delete D[V]}delete n[v]}}function R(v){if(n[v.id]===void 0)return;const D=n[v.id];for(const V in D){const z=D[V];for(const J in z)h(z[J].object),delete z[J];delete D[V]}delete n[v.id]}function P(v){for(const D in n){const V=n[D];if(V[v.id]===void 0)continue;const z=V[v.id];for(const J in z)h(z[J].object),delete z[J];delete V[v.id]}}function C(){M(),a=!0,r!==s&&(r=s,c(r.object))}function M(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:o,reset:C,resetDefaultState:M,dispose:I,releaseStatesOfGeometry:R,releaseStatesOfProgram:P,initAttributes:_,enableAttribute:m,disableUnusedAttributes:b}}function nm(i,e,t){let n;function s(c){n=c}function r(c,h){i.drawArrays(n,c,h),t.update(h,n,1)}function a(c,h,d){d!==0&&(i.drawArraysInstanced(n,c,h,d),t.update(h,n,d))}function o(c,h,d){if(d===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(n,c,0,h,0,d);let p=0;for(let g=0;g<d;g++)p+=h[g];t.update(p,n,1)}function l(c,h,d,f){if(d===0)return;const p=e.get("WEBGL_multi_draw");if(p===null)for(let g=0;g<c.length;g++)a(c[g],h[g],f[g]);else{p.multiDrawArraysInstancedWEBGL(n,c,0,h,0,f,0,d);let g=0;for(let _=0;_<d;_++)g+=h[_]*f[_];t.update(g,n,1)}}this.setMode=s,this.render=r,this.renderInstances=a,this.renderMultiDraw=o,this.renderMultiDrawInstances=l}function im(i,e,t,n){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){const P=e.get("EXT_texture_filter_anisotropic");s=i.getParameter(P.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function a(P){return!(P!==yn&&n.convert(P)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(P){const C=P===ks&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(P!==Hn&&n.convert(P)!==i.getParameter(i.IMPLEMENTATION_COLOR_READ_TYPE)&&P!==Bn&&!C)}function l(P){if(P==="highp"){if(i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.HIGH_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.HIGH_FLOAT).precision>0)return"highp";P="mediump"}return P==="mediump"&&i.getShaderPrecisionFormat(i.VERTEX_SHADER,i.MEDIUM_FLOAT).precision>0&&i.getShaderPrecisionFormat(i.FRAGMENT_SHADER,i.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp";const h=l(c);h!==c&&(console.warn("THREE.WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);const d=t.logarithmicDepthBuffer===!0,f=t.reverseDepthBuffer===!0&&e.has("EXT_clip_control"),p=i.getParameter(i.MAX_TEXTURE_IMAGE_UNITS),g=i.getParameter(i.MAX_VERTEX_TEXTURE_IMAGE_UNITS),_=i.getParameter(i.MAX_TEXTURE_SIZE),m=i.getParameter(i.MAX_CUBE_MAP_TEXTURE_SIZE),u=i.getParameter(i.MAX_VERTEX_ATTRIBS),b=i.getParameter(i.MAX_VERTEX_UNIFORM_VECTORS),T=i.getParameter(i.MAX_VARYING_VECTORS),y=i.getParameter(i.MAX_FRAGMENT_UNIFORM_VECTORS),I=g>0,R=i.getParameter(i.MAX_SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:d,reverseDepthBuffer:f,maxTextures:p,maxVertexTextures:g,maxTextureSize:_,maxCubemapSize:m,maxAttributes:u,maxVertexUniforms:b,maxVaryings:T,maxFragmentUniforms:y,vertexTextures:I,maxSamples:R}}function sm(i){const e=this;let t=null,n=0,s=!1,r=!1;const a=new mi,o=new Ge,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(d,f){const p=d.length!==0||f||n!==0||s;return s=f,n=d.length,p},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(d,f){t=h(d,f,0)},this.setState=function(d,f,p){const g=d.clippingPlanes,_=d.clipIntersection,m=d.clipShadows,u=i.get(d);if(!s||g===null||g.length===0||r&&!m)r?h(null):c();else{const b=r?0:n,T=b*4;let y=u.clippingState||null;l.value=y,y=h(g,f,T,p);for(let I=0;I!==T;++I)y[I]=t[I];u.clippingState=y,this.numIntersection=_?this.numPlanes:0,this.numPlanes+=b}};function c(){l.value!==t&&(l.value=t,l.needsUpdate=n>0),e.numPlanes=n,e.numIntersection=0}function h(d,f,p,g){const _=d!==null?d.length:0;let m=null;if(_!==0){if(m=l.value,g!==!0||m===null){const u=p+_*4,b=f.matrixWorldInverse;o.getNormalMatrix(b),(m===null||m.length<u)&&(m=new Float32Array(u));for(let T=0,y=p;T!==_;++T,y+=4)a.copy(d[T]).applyMatrix4(b,o),a.normal.toArray(m,y),m[y+3]=a.constant}l.value=m,l.needsUpdate=!0}return e.numPlanes=_,e.numIntersection=0,m}}function rm(i){let e=new WeakMap;function t(a,o){return o===Qa?a.mapping=rs:o===eo&&(a.mapping=as),a}function n(a){if(a&&a.isTexture){const o=a.mapping;if(o===Qa||o===eo)if(e.has(a)){const l=e.get(a).texture;return t(l,a.mapping)}else{const l=a.image;if(l&&l.height>0){const c=new iu(l.height);return c.fromEquirectangularTexture(i,a),e.set(a,c),a.addEventListener("dispose",s),t(c.texture,a.mapping)}else return null}}return a}function s(a){const o=a.target;o.removeEventListener("dispose",s);const l=e.get(o);l!==void 0&&(e.delete(o),l.dispose())}function r(){e=new WeakMap}return{get:n,dispose:r}}const Qi=4,Xl=[.125,.215,.35,.446,.526,.582],xi=20,Ra=new ah,ql=new He;let Ca=null,Pa=0,La=0,Ia=!1;const gi=(1+Math.sqrt(5))/2,$i=1/gi,$l=[new A(-gi,$i,0),new A(gi,$i,0),new A(-$i,0,gi),new A($i,0,gi),new A(0,gi,-$i),new A(0,gi,$i),new A(-1,1,-1),new A(1,1,-1),new A(-1,1,1),new A(1,1,1)];class Yl{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(e,t=0,n=.1,s=100){Ca=this._renderer.getRenderTarget(),Pa=this._renderer.getActiveCubeFace(),La=this._renderer.getActiveMipmapLevel(),Ia=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(256);const r=this._allocateTargets();return r.depthBuffer=!0,this._sceneToCubeUV(e,n,s,r),t>0&&this._blur(r,0,0,t),this._applyPMREM(r),this._cleanup(r),r}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=jl(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Zl(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodPlanes.length;e++)this._lodPlanes[e].dispose()}_cleanup(e){this._renderer.setRenderTarget(Ca,Pa,La),this._renderer.xr.enabled=Ia,e.scissorTest=!1,_r(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===rs||e.mapping===as?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),Ca=this._renderer.getRenderTarget(),Pa=this._renderer.getActiveCubeFace(),La=this._renderer.getActiveMipmapLevel(),Ia=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;const n=t||this._allocateTargets();return this._textureToCubeUV(e,n),this._applyPMREM(n),this._cleanup(n),n}_allocateTargets(){const e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,n={magFilter:Tn,minFilter:Tn,generateMipmaps:!1,type:ks,format:yn,colorSpace:cs,depthBuffer:!1},s=Kl(e,t,n);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=Kl(e,t,n);const{_lodMax:r}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=am(r)),this._blurMaterial=om(r,e,t)}return s}_compileMaterial(e){const t=new ue(this._lodPlanes[0],e);this._renderer.compile(t,Ra)}_sceneToCubeUV(e,t,n,s){const o=new nn(90,1,t,n),l=[1,-1,1,1,1,1],c=[1,1,1,-1,-1,-1],h=this._renderer,d=h.autoClear,f=h.toneMapping;h.getClearColor(ql),h.toneMapping=ii,h.autoClear=!1;const p=new qe({name:"PMREM.Background",side:Yt,depthWrite:!1,depthTest:!1}),g=new ue(new ct,p);let _=!1;const m=e.background;m?m.isColor&&(p.color.copy(m),e.background=null,_=!0):(p.color.copy(ql),_=!0);for(let u=0;u<6;u++){const b=u%3;b===0?(o.up.set(0,l[u],0),o.lookAt(c[u],0,0)):b===1?(o.up.set(0,0,l[u]),o.lookAt(0,c[u],0)):(o.up.set(0,l[u],0),o.lookAt(0,0,c[u]));const T=this._cubeSize;_r(s,b*T,u>2?T:0,T,T),h.setRenderTarget(s),_&&h.render(g,o),h.render(e,o)}g.geometry.dispose(),g.material.dispose(),h.toneMapping=f,h.autoClear=d,e.background=m}_textureToCubeUV(e,t){const n=this._renderer,s=e.mapping===rs||e.mapping===as;s?(this._cubemapMaterial===null&&(this._cubemapMaterial=jl()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=Zl());const r=s?this._cubemapMaterial:this._equirectMaterial,a=new ue(this._lodPlanes[0],r),o=r.uniforms;o.envMap.value=e;const l=this._cubeSize;_r(t,0,0,3*l,2*l),n.setRenderTarget(t),n.render(a,Ra)}_applyPMREM(e){const t=this._renderer,n=t.autoClear;t.autoClear=!1;const s=this._lodPlanes.length;for(let r=1;r<s;r++){const a=Math.sqrt(this._sigmas[r]*this._sigmas[r]-this._sigmas[r-1]*this._sigmas[r-1]),o=$l[(s-r-1)%$l.length];this._blur(e,r-1,r,a,o)}t.autoClear=n}_blur(e,t,n,s,r){const a=this._pingPongRenderTarget;this._halfBlur(e,a,t,n,s,"latitudinal",r),this._halfBlur(a,e,n,n,s,"longitudinal",r)}_halfBlur(e,t,n,s,r,a,o){const l=this._renderer,c=this._blurMaterial;a!=="latitudinal"&&a!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");const h=3,d=new ue(this._lodPlanes[s],c),f=c.uniforms,p=this._sizeLods[n]-1,g=isFinite(r)?Math.PI/(2*p):2*Math.PI/(2*xi-1),_=r/g,m=isFinite(r)?1+Math.floor(h*_):xi;m>xi&&console.warn(`sigmaRadians, ${r}, is too large and will clip, as it requested ${m} samples when the maximum is set to ${xi}`);const u=[];let b=0;for(let P=0;P<xi;++P){const C=P/_,M=Math.exp(-C*C/2);u.push(M),P===0?b+=M:P<m&&(b+=2*M)}for(let P=0;P<u.length;P++)u[P]=u[P]/b;f.envMap.value=e.texture,f.samples.value=m,f.weights.value=u,f.latitudinal.value=a==="latitudinal",o&&(f.poleAxis.value=o);const{_lodMax:T}=this;f.dTheta.value=g,f.mipInt.value=T-n;const y=this._sizeLods[s],I=3*y*(s>T-Qi?s-T+Qi:0),R=4*(this._cubeSize-y);_r(t,I,R,3*y,2*y),l.setRenderTarget(t),l.render(d,Ra)}}function am(i){const e=[],t=[],n=[];let s=i;const r=i-Qi+1+Xl.length;for(let a=0;a<r;a++){const o=Math.pow(2,s);t.push(o);let l=1/o;a>i-Qi?l=Xl[a-i+Qi-1]:a===0&&(l=0),n.push(l);const c=1/(o-2),h=-c,d=1+c,f=[h,h,d,h,d,d,h,h,d,d,h,d],p=6,g=6,_=3,m=2,u=1,b=new Float32Array(_*g*p),T=new Float32Array(m*g*p),y=new Float32Array(u*g*p);for(let R=0;R<p;R++){const P=R%3*2/3-1,C=R>2?0:-1,M=[P,C,0,P+2/3,C,0,P+2/3,C+1,0,P,C,0,P+2/3,C+1,0,P,C+1,0];b.set(M,_*g*R),T.set(f,m*g*R);const v=[R,R,R,R,R,R];y.set(v,u*g*R)}const I=new Bt;I.setAttribute("position",new rn(b,_)),I.setAttribute("uv",new rn(T,m)),I.setAttribute("faceIndex",new rn(y,u)),e.push(I),s>Qi&&s--}return{lodPlanes:e,sizeLods:t,sigmas:n}}function Kl(i,e,t){const n=new Ei(i,e,t);return n.texture.mapping=Kr,n.texture.name="PMREM.cubeUv",n.scissorTest=!0,n}function _r(i,e,t,n,s){i.viewport.set(e,t,n,s),i.scissor.set(e,t,n,s)}function om(i,e,t){const n=new Float32Array(xi),s=new A(0,1,0);return new ai({name:"SphericalGaussianBlur",defines:{n:xi,CUBEUV_TEXEL_WIDTH:1/e,CUBEUV_TEXEL_HEIGHT:1/t,CUBEUV_MAX_MIP:`${i}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:n},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:s}},vertexShader:el(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:ni,depthTest:!1,depthWrite:!1})}function Zl(){return new ai({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:el(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:ni,depthTest:!1,depthWrite:!1})}function jl(){return new ai({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:el(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:ni,depthTest:!1,depthWrite:!1})}function el(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function lm(i){let e=new WeakMap,t=null;function n(o){if(o&&o.isTexture){const l=o.mapping,c=l===Qa||l===eo,h=l===rs||l===as;if(c||h){let d=e.get(o);const f=d!==void 0?d.texture.pmremVersion:0;if(o.isRenderTargetTexture&&o.pmremVersion!==f)return t===null&&(t=new Yl(i)),d=c?t.fromEquirectangular(o,d):t.fromCubemap(o,d),d.texture.pmremVersion=o.pmremVersion,e.set(o,d),d.texture;if(d!==void 0)return d.texture;{const p=o.image;return c&&p&&p.height>0||h&&p&&s(p)?(t===null&&(t=new Yl(i)),d=c?t.fromEquirectangular(o):t.fromCubemap(o),d.texture.pmremVersion=o.pmremVersion,e.set(o,d),o.addEventListener("dispose",r),d.texture):null}}}return o}function s(o){let l=0;const c=6;for(let h=0;h<c;h++)o[h]!==void 0&&l++;return l===c}function r(o){const l=o.target;l.removeEventListener("dispose",r);const c=e.get(l);c!==void 0&&(e.delete(l),c.dispose())}function a(){e=new WeakMap,t!==null&&(t.dispose(),t=null)}return{get:n,dispose:a}}function cm(i){const e={};function t(n){if(e[n]!==void 0)return e[n];let s;switch(n){case"WEBGL_depth_texture":s=i.getExtension("WEBGL_depth_texture")||i.getExtension("MOZ_WEBGL_depth_texture")||i.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":s=i.getExtension("EXT_texture_filter_anisotropic")||i.getExtension("MOZ_EXT_texture_filter_anisotropic")||i.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":s=i.getExtension("WEBGL_compressed_texture_s3tc")||i.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||i.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":s=i.getExtension("WEBGL_compressed_texture_pvrtc")||i.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:s=i.getExtension(n)}return e[n]=s,s}return{has:function(n){return t(n)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(n){const s=t(n);return s===null&&ji("THREE.WebGLRenderer: "+n+" extension not supported."),s}}}function hm(i,e,t,n){const s={},r=new WeakMap;function a(d){const f=d.target;f.index!==null&&e.remove(f.index);for(const g in f.attributes)e.remove(f.attributes[g]);f.removeEventListener("dispose",a),delete s[f.id];const p=r.get(f);p&&(e.remove(p),r.delete(f)),n.releaseStatesOfGeometry(f),f.isInstancedBufferGeometry===!0&&delete f._maxInstanceCount,t.memory.geometries--}function o(d,f){return s[f.id]===!0||(f.addEventListener("dispose",a),s[f.id]=!0,t.memory.geometries++),f}function l(d){const f=d.attributes;for(const p in f)e.update(f[p],i.ARRAY_BUFFER)}function c(d){const f=[],p=d.index,g=d.attributes.position;let _=0;if(p!==null){const b=p.array;_=p.version;for(let T=0,y=b.length;T<y;T+=3){const I=b[T+0],R=b[T+1],P=b[T+2];f.push(I,R,R,P,P,I)}}else if(g!==void 0){const b=g.array;_=g.version;for(let T=0,y=b.length/3-1;T<y;T+=3){const I=T+0,R=T+1,P=T+2;f.push(I,R,R,P,P,I)}}else return;const m=new(Wc(f)?Kc:Yc)(f,1);m.version=_;const u=r.get(d);u&&e.remove(u),r.set(d,m)}function h(d){const f=r.get(d);if(f){const p=d.index;p!==null&&f.version<p.version&&c(d)}else c(d);return r.get(d)}return{get:o,update:l,getWireframeAttribute:h}}function dm(i,e,t){let n;function s(f){n=f}let r,a;function o(f){r=f.type,a=f.bytesPerElement}function l(f,p){i.drawElements(n,p,r,f*a),t.update(p,n,1)}function c(f,p,g){g!==0&&(i.drawElementsInstanced(n,p,r,f*a,g),t.update(p,n,g))}function h(f,p,g){if(g===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(n,p,0,r,f,0,g);let m=0;for(let u=0;u<g;u++)m+=p[u];t.update(m,n,1)}function d(f,p,g,_){if(g===0)return;const m=e.get("WEBGL_multi_draw");if(m===null)for(let u=0;u<f.length;u++)c(f[u]/a,p[u],_[u]);else{m.multiDrawElementsInstancedWEBGL(n,p,0,r,f,0,_,0,g);let u=0;for(let b=0;b<g;b++)u+=p[b]*_[b];t.update(u,n,1)}}this.setMode=s,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h,this.renderMultiDrawInstances=d}function um(i){const e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function n(r,a,o){switch(t.calls++,a){case i.TRIANGLES:t.triangles+=o*(r/3);break;case i.LINES:t.lines+=o*(r/2);break;case i.LINE_STRIP:t.lines+=o*(r-1);break;case i.LINE_LOOP:t.lines+=o*r;break;case i.POINTS:t.points+=o*r;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",a);break}}function s(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:s,update:n}}function fm(i,e,t){const n=new WeakMap,s=new mt;function r(a,o,l){const c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,d=h!==void 0?h.length:0;let f=n.get(o);if(f===void 0||f.count!==d){let v=function(){C.dispose(),n.delete(o),o.removeEventListener("dispose",v)};var p=v;f!==void 0&&f.texture.dispose();const g=o.morphAttributes.position!==void 0,_=o.morphAttributes.normal!==void 0,m=o.morphAttributes.color!==void 0,u=o.morphAttributes.position||[],b=o.morphAttributes.normal||[],T=o.morphAttributes.color||[];let y=0;g===!0&&(y=1),_===!0&&(y=2),m===!0&&(y=3);let I=o.attributes.position.count*y,R=1;I>e.maxTextureSize&&(R=Math.ceil(I/e.maxTextureSize),I=e.maxTextureSize);const P=new Float32Array(I*R*4*d),C=new qc(P,I,R,d);C.type=Bn,C.needsUpdate=!0;const M=y*4;for(let D=0;D<d;D++){const V=u[D],z=b[D],J=T[D],X=I*R*4*D;for(let j=0;j<V.count;j++){const ie=j*M;g===!0&&(s.fromBufferAttribute(V,j),P[X+ie+0]=s.x,P[X+ie+1]=s.y,P[X+ie+2]=s.z,P[X+ie+3]=0),_===!0&&(s.fromBufferAttribute(z,j),P[X+ie+4]=s.x,P[X+ie+5]=s.y,P[X+ie+6]=s.z,P[X+ie+7]=0),m===!0&&(s.fromBufferAttribute(J,j),P[X+ie+8]=s.x,P[X+ie+9]=s.y,P[X+ie+10]=s.z,P[X+ie+11]=J.itemSize===4?s.w:1)}}f={count:d,texture:C,size:new Oe(I,R)},n.set(o,f),o.addEventListener("dispose",v)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(i,"morphTexture",a.morphTexture,t);else{let g=0;for(let m=0;m<c.length;m++)g+=c[m];const _=o.morphTargetsRelative?1:1-g;l.getUniforms().setValue(i,"morphTargetBaseInfluence",_),l.getUniforms().setValue(i,"morphTargetInfluences",c)}l.getUniforms().setValue(i,"morphTargetsTexture",f.texture,t),l.getUniforms().setValue(i,"morphTargetsTextureSize",f.size)}return{update:r}}function pm(i,e,t,n){let s=new WeakMap;function r(l){const c=n.render.frame,h=l.geometry,d=e.get(l,h);if(s.get(d)!==c&&(e.update(d),s.set(d,c)),l.isInstancedMesh&&(l.hasEventListener("dispose",o)===!1&&l.addEventListener("dispose",o),s.get(l)!==c&&(t.update(l.instanceMatrix,i.ARRAY_BUFFER),l.instanceColor!==null&&t.update(l.instanceColor,i.ARRAY_BUFFER),s.set(l,c))),l.isSkinnedMesh){const f=l.skeleton;s.get(f)!==c&&(f.update(),s.set(f,c))}return d}function a(){s=new WeakMap}function o(l){const c=l.target;c.removeEventListener("dispose",o),t.remove(c.instanceMatrix),c.instanceColor!==null&&t.remove(c.instanceColor)}return{update:r,dispose:a}}const lh=new Kt,Jl=new ih(1,1),ch=new qc,hh=new Gd,dh=new Jc,Ql=[],ec=[],tc=new Float32Array(16),nc=new Float32Array(9),ic=new Float32Array(4);function fs(i,e,t){const n=i[0];if(n<=0||n>0)return i;const s=e*t;let r=Ql[s];if(r===void 0&&(r=new Float32Array(s),Ql[s]=r),e!==0){n.toArray(r,0);for(let a=1,o=0;a!==e;++a)o+=t,i[a].toArray(r,o)}return r}function Nt(i,e){if(i.length!==e.length)return!1;for(let t=0,n=i.length;t<n;t++)if(i[t]!==e[t])return!1;return!0}function Ft(i,e){for(let t=0,n=e.length;t<n;t++)i[t]=e[t]}function Qr(i,e){let t=ec[e];t===void 0&&(t=new Int32Array(e),ec[e]=t);for(let n=0;n!==e;++n)t[n]=i.allocateTextureUnit();return t}function mm(i,e){const t=this.cache;t[0]!==e&&(i.uniform1f(this.addr,e),t[0]=e)}function gm(i,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Nt(t,e))return;i.uniform2fv(this.addr,e),Ft(t,e)}}function _m(i,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(i.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(Nt(t,e))return;i.uniform3fv(this.addr,e),Ft(t,e)}}function vm(i,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Nt(t,e))return;i.uniform4fv(this.addr,e),Ft(t,e)}}function xm(i,e){const t=this.cache,n=e.elements;if(n===void 0){if(Nt(t,e))return;i.uniformMatrix2fv(this.addr,!1,e),Ft(t,e)}else{if(Nt(t,n))return;ic.set(n),i.uniformMatrix2fv(this.addr,!1,ic),Ft(t,n)}}function ym(i,e){const t=this.cache,n=e.elements;if(n===void 0){if(Nt(t,e))return;i.uniformMatrix3fv(this.addr,!1,e),Ft(t,e)}else{if(Nt(t,n))return;nc.set(n),i.uniformMatrix3fv(this.addr,!1,nc),Ft(t,n)}}function Mm(i,e){const t=this.cache,n=e.elements;if(n===void 0){if(Nt(t,e))return;i.uniformMatrix4fv(this.addr,!1,e),Ft(t,e)}else{if(Nt(t,n))return;tc.set(n),i.uniformMatrix4fv(this.addr,!1,tc),Ft(t,n)}}function Sm(i,e){const t=this.cache;t[0]!==e&&(i.uniform1i(this.addr,e),t[0]=e)}function Em(i,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Nt(t,e))return;i.uniform2iv(this.addr,e),Ft(t,e)}}function bm(i,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Nt(t,e))return;i.uniform3iv(this.addr,e),Ft(t,e)}}function Tm(i,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Nt(t,e))return;i.uniform4iv(this.addr,e),Ft(t,e)}}function wm(i,e){const t=this.cache;t[0]!==e&&(i.uniform1ui(this.addr,e),t[0]=e)}function Am(i,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(i.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Nt(t,e))return;i.uniform2uiv(this.addr,e),Ft(t,e)}}function Rm(i,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(i.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Nt(t,e))return;i.uniform3uiv(this.addr,e),Ft(t,e)}}function Cm(i,e){const t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(i.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Nt(t,e))return;i.uniform4uiv(this.addr,e),Ft(t,e)}}function Pm(i,e,t){const n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s);let r;this.type===i.SAMPLER_2D_SHADOW?(Jl.compareFunction=Vc,r=Jl):r=lh,t.setTexture2D(e||r,s)}function Lm(i,e,t){const n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTexture3D(e||hh,s)}function Im(i,e,t){const n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTextureCube(e||dh,s)}function Dm(i,e,t){const n=this.cache,s=t.allocateTextureUnit();n[0]!==s&&(i.uniform1i(this.addr,s),n[0]=s),t.setTexture2DArray(e||ch,s)}function Um(i){switch(i){case 5126:return mm;case 35664:return gm;case 35665:return _m;case 35666:return vm;case 35674:return xm;case 35675:return ym;case 35676:return Mm;case 5124:case 35670:return Sm;case 35667:case 35671:return Em;case 35668:case 35672:return bm;case 35669:case 35673:return Tm;case 5125:return wm;case 36294:return Am;case 36295:return Rm;case 36296:return Cm;case 35678:case 36198:case 36298:case 36306:case 35682:return Pm;case 35679:case 36299:case 36307:return Lm;case 35680:case 36300:case 36308:case 36293:return Im;case 36289:case 36303:case 36311:case 36292:return Dm}}function Nm(i,e){i.uniform1fv(this.addr,e)}function Fm(i,e){const t=fs(e,this.size,2);i.uniform2fv(this.addr,t)}function Bm(i,e){const t=fs(e,this.size,3);i.uniform3fv(this.addr,t)}function Om(i,e){const t=fs(e,this.size,4);i.uniform4fv(this.addr,t)}function km(i,e){const t=fs(e,this.size,4);i.uniformMatrix2fv(this.addr,!1,t)}function zm(i,e){const t=fs(e,this.size,9);i.uniformMatrix3fv(this.addr,!1,t)}function Gm(i,e){const t=fs(e,this.size,16);i.uniformMatrix4fv(this.addr,!1,t)}function Hm(i,e){i.uniform1iv(this.addr,e)}function Vm(i,e){i.uniform2iv(this.addr,e)}function Wm(i,e){i.uniform3iv(this.addr,e)}function Xm(i,e){i.uniform4iv(this.addr,e)}function qm(i,e){i.uniform1uiv(this.addr,e)}function $m(i,e){i.uniform2uiv(this.addr,e)}function Ym(i,e){i.uniform3uiv(this.addr,e)}function Km(i,e){i.uniform4uiv(this.addr,e)}function Zm(i,e,t){const n=this.cache,s=e.length,r=Qr(t,s);Nt(n,r)||(i.uniform1iv(this.addr,r),Ft(n,r));for(let a=0;a!==s;++a)t.setTexture2D(e[a]||lh,r[a])}function jm(i,e,t){const n=this.cache,s=e.length,r=Qr(t,s);Nt(n,r)||(i.uniform1iv(this.addr,r),Ft(n,r));for(let a=0;a!==s;++a)t.setTexture3D(e[a]||hh,r[a])}function Jm(i,e,t){const n=this.cache,s=e.length,r=Qr(t,s);Nt(n,r)||(i.uniform1iv(this.addr,r),Ft(n,r));for(let a=0;a!==s;++a)t.setTextureCube(e[a]||dh,r[a])}function Qm(i,e,t){const n=this.cache,s=e.length,r=Qr(t,s);Nt(n,r)||(i.uniform1iv(this.addr,r),Ft(n,r));for(let a=0;a!==s;++a)t.setTexture2DArray(e[a]||ch,r[a])}function e0(i){switch(i){case 5126:return Nm;case 35664:return Fm;case 35665:return Bm;case 35666:return Om;case 35674:return km;case 35675:return zm;case 35676:return Gm;case 5124:case 35670:return Hm;case 35667:case 35671:return Vm;case 35668:case 35672:return Wm;case 35669:case 35673:return Xm;case 5125:return qm;case 36294:return $m;case 36295:return Ym;case 36296:return Km;case 35678:case 36198:case 36298:case 36306:case 35682:return Zm;case 35679:case 36299:case 36307:return jm;case 35680:case 36300:case 36308:case 36293:return Jm;case 36289:case 36303:case 36311:case 36292:return Qm}}class t0{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=Um(t.type)}}class n0{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=e0(t.type)}}class i0{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){const s=this.seq;for(let r=0,a=s.length;r!==a;++r){const o=s[r];o.setValue(e,t[o.id],n)}}}const Da=/(\w+)(\])?(\[|\.)?/g;function sc(i,e){i.seq.push(e),i.map[e.id]=e}function s0(i,e,t){const n=i.name,s=n.length;for(Da.lastIndex=0;;){const r=Da.exec(n),a=Da.lastIndex;let o=r[1];const l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===s){sc(t,c===void 0?new t0(o,i,e):new n0(o,i,e));break}else{let d=t.map[o];d===void 0&&(d=new i0(o),sc(t,d)),t=d}}}class Ir{constructor(e,t){this.seq=[],this.map={};const n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let s=0;s<n;++s){const r=e.getActiveUniform(t,s),a=e.getUniformLocation(t,r.name);s0(r,a,this)}}setValue(e,t,n,s){const r=this.map[t];r!==void 0&&r.setValue(e,n,s)}setOptional(e,t,n){const s=t[n];s!==void 0&&this.setValue(e,n,s)}static upload(e,t,n,s){for(let r=0,a=t.length;r!==a;++r){const o=t[r],l=n[o.id];l.needsUpdate!==!1&&o.setValue(e,l.value,s)}}static seqWithValue(e,t){const n=[];for(let s=0,r=e.length;s!==r;++s){const a=e[s];a.id in t&&n.push(a)}return n}}function rc(i,e,t){const n=i.createShader(e);return i.shaderSource(n,t),i.compileShader(n),n}const r0=37297;let a0=0;function o0(i,e){const t=i.split(`
`),n=[],s=Math.max(e-6,0),r=Math.min(e+6,t.length);for(let a=s;a<r;a++){const o=a+1;n.push(`${o===e?">":" "} ${o}: ${t[a]}`)}return n.join(`
`)}const ac=new Ge;function l0(i){at._getMatrix(ac,at.workingColorSpace,i);const e=`mat3( ${ac.elements.map(t=>t.toFixed(4))} )`;switch(at.getTransfer(i)){case kr:return[e,"LinearTransferOETF"];case pt:return[e,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",i),[e,"LinearTransferOETF"]}}function oc(i,e,t){const n=i.getShaderParameter(e,i.COMPILE_STATUS),s=i.getShaderInfoLog(e).trim();if(n&&s==="")return"";const r=/ERROR: 0:(\d+)/.exec(s);if(r){const a=parseInt(r[1]);return t.toUpperCase()+`

`+s+`

`+o0(i.getShaderSource(e),a)}else return s}function c0(i,e){const t=l0(e);return[`vec4 ${i}( vec4 value ) {`,`	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`,"}"].join(`
`)}function h0(i,e){let t;switch(e){case Qh:t="Linear";break;case ed:t="Reinhard";break;case td:t="Cineon";break;case Lc:t="ACESFilmic";break;case id:t="AgX";break;case sd:t="Neutral";break;case nd:t="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",e),t="Linear"}return"vec3 "+i+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}const vr=new A;function d0(){at.getLuminanceCoefficients(vr);const i=vr.x.toFixed(4),e=vr.y.toFixed(4),t=vr.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${i}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function u0(i){return[i.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",i.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Cs).join(`
`)}function f0(i){const e=[];for(const t in i){const n=i[t];n!==!1&&e.push("#define "+t+" "+n)}return e.join(`
`)}function p0(i,e){const t={},n=i.getProgramParameter(e,i.ACTIVE_ATTRIBUTES);for(let s=0;s<n;s++){const r=i.getActiveAttrib(e,s),a=r.name;let o=1;r.type===i.FLOAT_MAT2&&(o=2),r.type===i.FLOAT_MAT3&&(o=3),r.type===i.FLOAT_MAT4&&(o=4),t[a]={type:r.type,location:i.getAttribLocation(e,a),locationSize:o}}return t}function Cs(i){return i!==""}function lc(i,e){const t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return i.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function cc(i,e){return i.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}const m0=/^[ \t]*#include +<([\w\d./]+)>/gm;function Io(i){return i.replace(m0,_0)}const g0=new Map;function _0(i,e){let t=We[e];if(t===void 0){const n=g0.get(e);if(n!==void 0)t=We[n],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,n);else throw new Error("Can not resolve #include <"+e+">")}return Io(t)}const v0=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function hc(i){return i.replace(v0,x0)}function x0(i,e,t,n){let s="";for(let r=parseInt(e);r<parseInt(t);r++)s+=n.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function dc(i){let e=`precision ${i.precision} float;
	precision ${i.precision} int;
	precision ${i.precision} sampler2D;
	precision ${i.precision} samplerCube;
	precision ${i.precision} sampler3D;
	precision ${i.precision} sampler2DArray;
	precision ${i.precision} sampler2DShadow;
	precision ${i.precision} samplerCubeShadow;
	precision ${i.precision} sampler2DArrayShadow;
	precision ${i.precision} isampler2D;
	precision ${i.precision} isampler3D;
	precision ${i.precision} isamplerCube;
	precision ${i.precision} isampler2DArray;
	precision ${i.precision} usampler2D;
	precision ${i.precision} usampler3D;
	precision ${i.precision} usamplerCube;
	precision ${i.precision} usampler2DArray;
	`;return i.precision==="highp"?e+=`
#define HIGH_PRECISION`:i.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:i.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}function y0(i){let e="SHADOWMAP_TYPE_BASIC";return i.shadowMapType===Cc?e="SHADOWMAP_TYPE_PCF":i.shadowMapType===Pc?e="SHADOWMAP_TYPE_PCF_SOFT":i.shadowMapType===Fn&&(e="SHADOWMAP_TYPE_VSM"),e}function M0(i){let e="ENVMAP_TYPE_CUBE";if(i.envMap)switch(i.envMapMode){case rs:case as:e="ENVMAP_TYPE_CUBE";break;case Kr:e="ENVMAP_TYPE_CUBE_UV";break}return e}function S0(i){let e="ENVMAP_MODE_REFLECTION";if(i.envMap)switch(i.envMapMode){case as:e="ENVMAP_MODE_REFRACTION";break}return e}function E0(i){let e="ENVMAP_BLENDING_NONE";if(i.envMap)switch(i.combine){case Yr:e="ENVMAP_BLENDING_MULTIPLY";break;case jh:e="ENVMAP_BLENDING_MIX";break;case Jh:e="ENVMAP_BLENDING_ADD";break}return e}function b0(i){const e=i.envMapCubeUVHeight;if(e===null)return null;const t=Math.log2(e)-2,n=1/e;return{texelWidth:1/(3*Math.max(Math.pow(2,t),112)),texelHeight:n,maxMip:t}}function T0(i,e,t,n){const s=i.getContext(),r=t.defines;let a=t.vertexShader,o=t.fragmentShader;const l=y0(t),c=M0(t),h=S0(t),d=E0(t),f=b0(t),p=u0(t),g=f0(r),_=s.createProgram();let m,u,b=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(m=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g].filter(Cs).join(`
`),m.length>0&&(m+=`
`),u=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g].filter(Cs).join(`
`),u.length>0&&(u+=`
`)):(m=[dc(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",t.reverseDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Cs).join(`
`),u=[dc(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,g,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+d:"",f?"#define CUBEUV_TEXEL_WIDTH "+f.texelWidth:"",f?"#define CUBEUV_TEXEL_HEIGHT "+f.texelHeight:"",f?"#define CUBEUV_MAX_MIP "+f.maxMip+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor||t.batchingColor?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",t.reverseDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==ii?"#define TONE_MAPPING":"",t.toneMapping!==ii?We.tonemapping_pars_fragment:"",t.toneMapping!==ii?h0("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",We.colorspace_pars_fragment,c0("linearToOutputTexel",t.outputColorSpace),d0(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(Cs).join(`
`)),a=Io(a),a=lc(a,t),a=cc(a,t),o=Io(o),o=lc(o,t),o=cc(o,t),a=hc(a),o=hc(o),t.isRawShaderMaterial!==!0&&(b=`#version 300 es
`,m=[p,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+m,u=["#define varying in",t.glslVersion===fl?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===fl?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+u);const T=b+m+a,y=b+u+o,I=rc(s,s.VERTEX_SHADER,T),R=rc(s,s.FRAGMENT_SHADER,y);s.attachShader(_,I),s.attachShader(_,R),t.index0AttributeName!==void 0?s.bindAttribLocation(_,0,t.index0AttributeName):t.morphTargets===!0&&s.bindAttribLocation(_,0,"position"),s.linkProgram(_);function P(D){if(i.debug.checkShaderErrors){const V=s.getProgramInfoLog(_).trim(),z=s.getShaderInfoLog(I).trim(),J=s.getShaderInfoLog(R).trim();let X=!0,j=!0;if(s.getProgramParameter(_,s.LINK_STATUS)===!1)if(X=!1,typeof i.debug.onShaderError=="function")i.debug.onShaderError(s,_,I,R);else{const ie=oc(s,I,"vertex"),$=oc(s,R,"fragment");console.error("THREE.WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(_,s.VALIDATE_STATUS)+`

Material Name: `+D.name+`
Material Type: `+D.type+`

Program Info Log: `+V+`
`+ie+`
`+$)}else V!==""?console.warn("THREE.WebGLProgram: Program Info Log:",V):(z===""||J==="")&&(j=!1);j&&(D.diagnostics={runnable:X,programLog:V,vertexShader:{log:z,prefix:m},fragmentShader:{log:J,prefix:u}})}s.deleteShader(I),s.deleteShader(R),C=new Ir(s,_),M=p0(s,_)}let C;this.getUniforms=function(){return C===void 0&&P(this),C};let M;this.getAttributes=function(){return M===void 0&&P(this),M};let v=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return v===!1&&(v=s.getProgramParameter(_,r0)),v},this.destroy=function(){n.releaseStatesOfProgram(this),s.deleteProgram(_),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=a0++,this.cacheKey=e,this.usedTimes=1,this.program=_,this.vertexShader=I,this.fragmentShader=R,this}let w0=0;class A0{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e){const t=e.vertexShader,n=e.fragmentShader,s=this._getShaderStage(t),r=this._getShaderStage(n),a=this._getShaderCacheForMaterial(e);return a.has(s)===!1&&(a.add(s),s.usedTimes++),a.has(r)===!1&&(a.add(r),r.usedTimes++),this}remove(e){const t=this.materialCache.get(e);for(const n of t)n.usedTimes--,n.usedTimes===0&&this.shaderCache.delete(n.code);return this.materialCache.delete(e),this}getVertexShaderID(e){return this._getShaderStage(e.vertexShader).id}getFragmentShaderID(e){return this._getShaderStage(e.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){const t=this.materialCache;let n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){const t=this.shaderCache;let n=t.get(e);return n===void 0&&(n=new R0(e),t.set(e,n)),n}}class R0{constructor(e){this.id=w0++,this.code=e,this.usedTimes=0}}function C0(i,e,t,n,s,r,a){const o=new $o,l=new A0,c=new Set,h=[],d=s.logarithmicDepthBuffer,f=s.vertexTextures;let p=s.precision;const g={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function _(M){return c.add(M),M===0?"uv":`uv${M}`}function m(M,v,D,V,z){const J=V.fog,X=z.geometry,j=M.isMeshStandardMaterial?V.environment:null,ie=(M.isMeshStandardMaterial?t:e).get(M.envMap||j),$=ie&&ie.mapping===Kr?ie.image.height:null,le=g[M.type];M.precision!==null&&(p=s.getMaxPrecision(M.precision),p!==M.precision&&console.warn("THREE.WebGLProgram.getParameters:",M.precision,"not supported, using",p,"instead."));const U=X.morphAttributes.position||X.morphAttributes.normal||X.morphAttributes.color,Y=U!==void 0?U.length:0;let q=0;X.morphAttributes.position!==void 0&&(q=1),X.morphAttributes.normal!==void 0&&(q=2),X.morphAttributes.color!==void 0&&(q=3);let be,G,ne,ce;if(le){const ut=bn[le];be=ut.vertexShader,G=ut.fragmentShader}else be=M.vertexShader,G=M.fragmentShader,l.update(M),ne=l.getVertexShaderID(M),ce=l.getFragmentShaderID(M);const de=i.getRenderTarget(),Le=i.state.buffers.depth.getReversed(),Ne=z.isInstancedMesh===!0,Xe=z.isBatchedMesh===!0,gt=!!M.map,Ye=!!M.matcap,bt=!!ie,L=!!M.aoMap,Ue=!!M.lightMap,Te=!!M.bumpMap,Ce=!!M.normalMap,Ee=!!M.displacementMap,nt=!!M.emissiveMap,we=!!M.metalnessMap,w=!!M.roughnessMap,x=M.anisotropy>0,O=M.clearcoat>0,ee=M.dispersion>0,se=M.iridescence>0,Q=M.sheen>0,Ae=M.transmission>0,me=x&&!!M.anisotropyMap,xe=O&&!!M.clearcoatMap,et=O&&!!M.clearcoatNormalMap,oe=O&&!!M.clearcoatRoughnessMap,ye=se&&!!M.iridescenceMap,De=se&&!!M.iridescenceThicknessMap,Fe=Q&&!!M.sheenColorMap,Me=Q&&!!M.sheenRoughnessMap,je=!!M.specularMap,Ve=!!M.specularColorMap,xt=!!M.specularIntensityMap,N=Ae&&!!M.transmissionMap,fe=Ae&&!!M.thicknessMap,Z=!!M.gradientMap,te=!!M.alphaMap,_e=M.alphaTest>0,ge=!!M.alphaHash,ze=!!M.extensions;let Tt=ii;M.toneMapped&&(de===null||de.isXRRenderTarget===!0)&&(Tt=i.toneMapping);const Gt={shaderID:le,shaderType:M.type,shaderName:M.name,vertexShader:be,fragmentShader:G,defines:M.defines,customVertexShaderID:ne,customFragmentShaderID:ce,isRawShaderMaterial:M.isRawShaderMaterial===!0,glslVersion:M.glslVersion,precision:p,batching:Xe,batchingColor:Xe&&z._colorsTexture!==null,instancing:Ne,instancingColor:Ne&&z.instanceColor!==null,instancingMorph:Ne&&z.morphTexture!==null,supportsVertexTextures:f,outputColorSpace:de===null?i.outputColorSpace:de.isXRRenderTarget===!0?de.texture.colorSpace:cs,alphaToCoverage:!!M.alphaToCoverage,map:gt,matcap:Ye,envMap:bt,envMapMode:bt&&ie.mapping,envMapCubeUVHeight:$,aoMap:L,lightMap:Ue,bumpMap:Te,normalMap:Ce,displacementMap:f&&Ee,emissiveMap:nt,normalMapObjectSpace:Ce&&M.normalMapType===ld,normalMapTangentSpace:Ce&&M.normalMapType===Xo,metalnessMap:we,roughnessMap:w,anisotropy:x,anisotropyMap:me,clearcoat:O,clearcoatMap:xe,clearcoatNormalMap:et,clearcoatRoughnessMap:oe,dispersion:ee,iridescence:se,iridescenceMap:ye,iridescenceThicknessMap:De,sheen:Q,sheenColorMap:Fe,sheenRoughnessMap:Me,specularMap:je,specularColorMap:Ve,specularIntensityMap:xt,transmission:Ae,transmissionMap:N,thicknessMap:fe,gradientMap:Z,opaque:M.transparent===!1&&M.blending===ts&&M.alphaToCoverage===!1,alphaMap:te,alphaTest:_e,alphaHash:ge,combine:M.combine,mapUv:gt&&_(M.map.channel),aoMapUv:L&&_(M.aoMap.channel),lightMapUv:Ue&&_(M.lightMap.channel),bumpMapUv:Te&&_(M.bumpMap.channel),normalMapUv:Ce&&_(M.normalMap.channel),displacementMapUv:Ee&&_(M.displacementMap.channel),emissiveMapUv:nt&&_(M.emissiveMap.channel),metalnessMapUv:we&&_(M.metalnessMap.channel),roughnessMapUv:w&&_(M.roughnessMap.channel),anisotropyMapUv:me&&_(M.anisotropyMap.channel),clearcoatMapUv:xe&&_(M.clearcoatMap.channel),clearcoatNormalMapUv:et&&_(M.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:oe&&_(M.clearcoatRoughnessMap.channel),iridescenceMapUv:ye&&_(M.iridescenceMap.channel),iridescenceThicknessMapUv:De&&_(M.iridescenceThicknessMap.channel),sheenColorMapUv:Fe&&_(M.sheenColorMap.channel),sheenRoughnessMapUv:Me&&_(M.sheenRoughnessMap.channel),specularMapUv:je&&_(M.specularMap.channel),specularColorMapUv:Ve&&_(M.specularColorMap.channel),specularIntensityMapUv:xt&&_(M.specularIntensityMap.channel),transmissionMapUv:N&&_(M.transmissionMap.channel),thicknessMapUv:fe&&_(M.thicknessMap.channel),alphaMapUv:te&&_(M.alphaMap.channel),vertexTangents:!!X.attributes.tangent&&(Ce||x),vertexColors:M.vertexColors,vertexAlphas:M.vertexColors===!0&&!!X.attributes.color&&X.attributes.color.itemSize===4,pointsUvs:z.isPoints===!0&&!!X.attributes.uv&&(gt||te),fog:!!J,useFog:M.fog===!0,fogExp2:!!J&&J.isFogExp2,flatShading:M.flatShading===!0,sizeAttenuation:M.sizeAttenuation===!0,logarithmicDepthBuffer:d,reverseDepthBuffer:Le,skinning:z.isSkinnedMesh===!0,morphTargets:X.morphAttributes.position!==void 0,morphNormals:X.morphAttributes.normal!==void 0,morphColors:X.morphAttributes.color!==void 0,morphTargetsCount:Y,morphTextureStride:q,numDirLights:v.directional.length,numPointLights:v.point.length,numSpotLights:v.spot.length,numSpotLightMaps:v.spotLightMap.length,numRectAreaLights:v.rectArea.length,numHemiLights:v.hemi.length,numDirLightShadows:v.directionalShadowMap.length,numPointLightShadows:v.pointShadowMap.length,numSpotLightShadows:v.spotShadowMap.length,numSpotLightShadowsWithMaps:v.numSpotLightShadowsWithMaps,numLightProbes:v.numLightProbes,numClippingPlanes:a.numPlanes,numClipIntersection:a.numIntersection,dithering:M.dithering,shadowMapEnabled:i.shadowMap.enabled&&D.length>0,shadowMapType:i.shadowMap.type,toneMapping:Tt,decodeVideoTexture:gt&&M.map.isVideoTexture===!0&&at.getTransfer(M.map.colorSpace)===pt,decodeVideoTextureEmissive:nt&&M.emissiveMap.isVideoTexture===!0&&at.getTransfer(M.emissiveMap.colorSpace)===pt,premultipliedAlpha:M.premultipliedAlpha,doubleSided:M.side===Pt,flipSided:M.side===Yt,useDepthPacking:M.depthPacking>=0,depthPacking:M.depthPacking||0,index0AttributeName:M.index0AttributeName,extensionClipCullDistance:ze&&M.extensions.clipCullDistance===!0&&n.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(ze&&M.extensions.multiDraw===!0||Xe)&&n.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:n.has("KHR_parallel_shader_compile"),customProgramCacheKey:M.customProgramCacheKey()};return Gt.vertexUv1s=c.has(1),Gt.vertexUv2s=c.has(2),Gt.vertexUv3s=c.has(3),c.clear(),Gt}function u(M){const v=[];if(M.shaderID?v.push(M.shaderID):(v.push(M.customVertexShaderID),v.push(M.customFragmentShaderID)),M.defines!==void 0)for(const D in M.defines)v.push(D),v.push(M.defines[D]);return M.isRawShaderMaterial===!1&&(b(v,M),T(v,M),v.push(i.outputColorSpace)),v.push(M.customProgramCacheKey),v.join()}function b(M,v){M.push(v.precision),M.push(v.outputColorSpace),M.push(v.envMapMode),M.push(v.envMapCubeUVHeight),M.push(v.mapUv),M.push(v.alphaMapUv),M.push(v.lightMapUv),M.push(v.aoMapUv),M.push(v.bumpMapUv),M.push(v.normalMapUv),M.push(v.displacementMapUv),M.push(v.emissiveMapUv),M.push(v.metalnessMapUv),M.push(v.roughnessMapUv),M.push(v.anisotropyMapUv),M.push(v.clearcoatMapUv),M.push(v.clearcoatNormalMapUv),M.push(v.clearcoatRoughnessMapUv),M.push(v.iridescenceMapUv),M.push(v.iridescenceThicknessMapUv),M.push(v.sheenColorMapUv),M.push(v.sheenRoughnessMapUv),M.push(v.specularMapUv),M.push(v.specularColorMapUv),M.push(v.specularIntensityMapUv),M.push(v.transmissionMapUv),M.push(v.thicknessMapUv),M.push(v.combine),M.push(v.fogExp2),M.push(v.sizeAttenuation),M.push(v.morphTargetsCount),M.push(v.morphAttributeCount),M.push(v.numDirLights),M.push(v.numPointLights),M.push(v.numSpotLights),M.push(v.numSpotLightMaps),M.push(v.numHemiLights),M.push(v.numRectAreaLights),M.push(v.numDirLightShadows),M.push(v.numPointLightShadows),M.push(v.numSpotLightShadows),M.push(v.numSpotLightShadowsWithMaps),M.push(v.numLightProbes),M.push(v.shadowMapType),M.push(v.toneMapping),M.push(v.numClippingPlanes),M.push(v.numClipIntersection),M.push(v.depthPacking)}function T(M,v){o.disableAll(),v.supportsVertexTextures&&o.enable(0),v.instancing&&o.enable(1),v.instancingColor&&o.enable(2),v.instancingMorph&&o.enable(3),v.matcap&&o.enable(4),v.envMap&&o.enable(5),v.normalMapObjectSpace&&o.enable(6),v.normalMapTangentSpace&&o.enable(7),v.clearcoat&&o.enable(8),v.iridescence&&o.enable(9),v.alphaTest&&o.enable(10),v.vertexColors&&o.enable(11),v.vertexAlphas&&o.enable(12),v.vertexUv1s&&o.enable(13),v.vertexUv2s&&o.enable(14),v.vertexUv3s&&o.enable(15),v.vertexTangents&&o.enable(16),v.anisotropy&&o.enable(17),v.alphaHash&&o.enable(18),v.batching&&o.enable(19),v.dispersion&&o.enable(20),v.batchingColor&&o.enable(21),M.push(o.mask),o.disableAll(),v.fog&&o.enable(0),v.useFog&&o.enable(1),v.flatShading&&o.enable(2),v.logarithmicDepthBuffer&&o.enable(3),v.reverseDepthBuffer&&o.enable(4),v.skinning&&o.enable(5),v.morphTargets&&o.enable(6),v.morphNormals&&o.enable(7),v.morphColors&&o.enable(8),v.premultipliedAlpha&&o.enable(9),v.shadowMapEnabled&&o.enable(10),v.doubleSided&&o.enable(11),v.flipSided&&o.enable(12),v.useDepthPacking&&o.enable(13),v.dithering&&o.enable(14),v.transmission&&o.enable(15),v.sheen&&o.enable(16),v.opaque&&o.enable(17),v.pointsUvs&&o.enable(18),v.decodeVideoTexture&&o.enable(19),v.decodeVideoTextureEmissive&&o.enable(20),v.alphaToCoverage&&o.enable(21),M.push(o.mask)}function y(M){const v=g[M.type];let D;if(v){const V=bn[v];D=Qd.clone(V.uniforms)}else D=M.uniforms;return D}function I(M,v){let D;for(let V=0,z=h.length;V<z;V++){const J=h[V];if(J.cacheKey===v){D=J,++D.usedTimes;break}}return D===void 0&&(D=new T0(i,v,M,r),h.push(D)),D}function R(M){if(--M.usedTimes===0){const v=h.indexOf(M);h[v]=h[h.length-1],h.pop(),M.destroy()}}function P(M){l.remove(M)}function C(){l.dispose()}return{getParameters:m,getProgramCacheKey:u,getUniforms:y,acquireProgram:I,releaseProgram:R,releaseShaderCache:P,programs:h,dispose:C}}function P0(){let i=new WeakMap;function e(a){return i.has(a)}function t(a){let o=i.get(a);return o===void 0&&(o={},i.set(a,o)),o}function n(a){i.delete(a)}function s(a,o,l){i.get(a)[o]=l}function r(){i=new WeakMap}return{has:e,get:t,remove:n,update:s,dispose:r}}function L0(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.material.id!==e.material.id?i.material.id-e.material.id:i.z!==e.z?i.z-e.z:i.id-e.id}function uc(i,e){return i.groupOrder!==e.groupOrder?i.groupOrder-e.groupOrder:i.renderOrder!==e.renderOrder?i.renderOrder-e.renderOrder:i.z!==e.z?e.z-i.z:i.id-e.id}function fc(){const i=[];let e=0;const t=[],n=[],s=[];function r(){e=0,t.length=0,n.length=0,s.length=0}function a(d,f,p,g,_,m){let u=i[e];return u===void 0?(u={id:d.id,object:d,geometry:f,material:p,groupOrder:g,renderOrder:d.renderOrder,z:_,group:m},i[e]=u):(u.id=d.id,u.object=d,u.geometry=f,u.material=p,u.groupOrder=g,u.renderOrder=d.renderOrder,u.z=_,u.group=m),e++,u}function o(d,f,p,g,_,m){const u=a(d,f,p,g,_,m);p.transmission>0?n.push(u):p.transparent===!0?s.push(u):t.push(u)}function l(d,f,p,g,_,m){const u=a(d,f,p,g,_,m);p.transmission>0?n.unshift(u):p.transparent===!0?s.unshift(u):t.unshift(u)}function c(d,f){t.length>1&&t.sort(d||L0),n.length>1&&n.sort(f||uc),s.length>1&&s.sort(f||uc)}function h(){for(let d=e,f=i.length;d<f;d++){const p=i[d];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:t,transmissive:n,transparent:s,init:r,push:o,unshift:l,finish:h,sort:c}}function I0(){let i=new WeakMap;function e(n,s){const r=i.get(n);let a;return r===void 0?(a=new fc,i.set(n,[a])):s>=r.length?(a=new fc,r.push(a)):a=r[s],a}function t(){i=new WeakMap}return{get:e,dispose:t}}function D0(){const i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"DirectionalLight":t={direction:new A,color:new He};break;case"SpotLight":t={position:new A,direction:new A,color:new He,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new A,color:new He,distance:0,decay:0};break;case"HemisphereLight":t={direction:new A,skyColor:new He,groundColor:new He};break;case"RectAreaLight":t={color:new He,position:new A,halfWidth:new A,halfHeight:new A};break}return i[e.id]=t,t}}}function U0(){const i={};return{get:function(e){if(i[e.id]!==void 0)return i[e.id];let t;switch(e.type){case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Oe};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Oe};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Oe,shadowCameraNear:1,shadowCameraFar:1e3};break}return i[e.id]=t,t}}}let N0=0;function F0(i,e){return(e.castShadow?2:0)-(i.castShadow?2:0)+(e.map?1:0)-(i.map?1:0)}function B0(i){const e=new D0,t=U0(),n={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)n.probe.push(new A);const s=new A,r=new vt,a=new vt;function o(c){let h=0,d=0,f=0;for(let M=0;M<9;M++)n.probe[M].set(0,0,0);let p=0,g=0,_=0,m=0,u=0,b=0,T=0,y=0,I=0,R=0,P=0;c.sort(F0);for(let M=0,v=c.length;M<v;M++){const D=c[M],V=D.color,z=D.intensity,J=D.distance,X=D.shadow&&D.shadow.map?D.shadow.map.texture:null;if(D.isAmbientLight)h+=V.r*z,d+=V.g*z,f+=V.b*z;else if(D.isLightProbe){for(let j=0;j<9;j++)n.probe[j].addScaledVector(D.sh.coefficients[j],z);P++}else if(D.isDirectionalLight){const j=e.get(D);if(j.color.copy(D.color).multiplyScalar(D.intensity),D.castShadow){const ie=D.shadow,$=t.get(D);$.shadowIntensity=ie.intensity,$.shadowBias=ie.bias,$.shadowNormalBias=ie.normalBias,$.shadowRadius=ie.radius,$.shadowMapSize=ie.mapSize,n.directionalShadow[p]=$,n.directionalShadowMap[p]=X,n.directionalShadowMatrix[p]=D.shadow.matrix,b++}n.directional[p]=j,p++}else if(D.isSpotLight){const j=e.get(D);j.position.setFromMatrixPosition(D.matrixWorld),j.color.copy(V).multiplyScalar(z),j.distance=J,j.coneCos=Math.cos(D.angle),j.penumbraCos=Math.cos(D.angle*(1-D.penumbra)),j.decay=D.decay,n.spot[_]=j;const ie=D.shadow;if(D.map&&(n.spotLightMap[I]=D.map,I++,ie.updateMatrices(D),D.castShadow&&R++),n.spotLightMatrix[_]=ie.matrix,D.castShadow){const $=t.get(D);$.shadowIntensity=ie.intensity,$.shadowBias=ie.bias,$.shadowNormalBias=ie.normalBias,$.shadowRadius=ie.radius,$.shadowMapSize=ie.mapSize,n.spotShadow[_]=$,n.spotShadowMap[_]=X,y++}_++}else if(D.isRectAreaLight){const j=e.get(D);j.color.copy(V).multiplyScalar(z),j.halfWidth.set(D.width*.5,0,0),j.halfHeight.set(0,D.height*.5,0),n.rectArea[m]=j,m++}else if(D.isPointLight){const j=e.get(D);if(j.color.copy(D.color).multiplyScalar(D.intensity),j.distance=D.distance,j.decay=D.decay,D.castShadow){const ie=D.shadow,$=t.get(D);$.shadowIntensity=ie.intensity,$.shadowBias=ie.bias,$.shadowNormalBias=ie.normalBias,$.shadowRadius=ie.radius,$.shadowMapSize=ie.mapSize,$.shadowCameraNear=ie.camera.near,$.shadowCameraFar=ie.camera.far,n.pointShadow[g]=$,n.pointShadowMap[g]=X,n.pointShadowMatrix[g]=D.shadow.matrix,T++}n.point[g]=j,g++}else if(D.isHemisphereLight){const j=e.get(D);j.skyColor.copy(D.color).multiplyScalar(z),j.groundColor.copy(D.groundColor).multiplyScalar(z),n.hemi[u]=j,u++}}m>0&&(i.has("OES_texture_float_linear")===!0?(n.rectAreaLTC1=he.LTC_FLOAT_1,n.rectAreaLTC2=he.LTC_FLOAT_2):(n.rectAreaLTC1=he.LTC_HALF_1,n.rectAreaLTC2=he.LTC_HALF_2)),n.ambient[0]=h,n.ambient[1]=d,n.ambient[2]=f;const C=n.hash;(C.directionalLength!==p||C.pointLength!==g||C.spotLength!==_||C.rectAreaLength!==m||C.hemiLength!==u||C.numDirectionalShadows!==b||C.numPointShadows!==T||C.numSpotShadows!==y||C.numSpotMaps!==I||C.numLightProbes!==P)&&(n.directional.length=p,n.spot.length=_,n.rectArea.length=m,n.point.length=g,n.hemi.length=u,n.directionalShadow.length=b,n.directionalShadowMap.length=b,n.pointShadow.length=T,n.pointShadowMap.length=T,n.spotShadow.length=y,n.spotShadowMap.length=y,n.directionalShadowMatrix.length=b,n.pointShadowMatrix.length=T,n.spotLightMatrix.length=y+I-R,n.spotLightMap.length=I,n.numSpotLightShadowsWithMaps=R,n.numLightProbes=P,C.directionalLength=p,C.pointLength=g,C.spotLength=_,C.rectAreaLength=m,C.hemiLength=u,C.numDirectionalShadows=b,C.numPointShadows=T,C.numSpotShadows=y,C.numSpotMaps=I,C.numLightProbes=P,n.version=N0++)}function l(c,h){let d=0,f=0,p=0,g=0,_=0;const m=h.matrixWorldInverse;for(let u=0,b=c.length;u<b;u++){const T=c[u];if(T.isDirectionalLight){const y=n.directional[d];y.direction.setFromMatrixPosition(T.matrixWorld),s.setFromMatrixPosition(T.target.matrixWorld),y.direction.sub(s),y.direction.transformDirection(m),d++}else if(T.isSpotLight){const y=n.spot[p];y.position.setFromMatrixPosition(T.matrixWorld),y.position.applyMatrix4(m),y.direction.setFromMatrixPosition(T.matrixWorld),s.setFromMatrixPosition(T.target.matrixWorld),y.direction.sub(s),y.direction.transformDirection(m),p++}else if(T.isRectAreaLight){const y=n.rectArea[g];y.position.setFromMatrixPosition(T.matrixWorld),y.position.applyMatrix4(m),a.identity(),r.copy(T.matrixWorld),r.premultiply(m),a.extractRotation(r),y.halfWidth.set(T.width*.5,0,0),y.halfHeight.set(0,T.height*.5,0),y.halfWidth.applyMatrix4(a),y.halfHeight.applyMatrix4(a),g++}else if(T.isPointLight){const y=n.point[f];y.position.setFromMatrixPosition(T.matrixWorld),y.position.applyMatrix4(m),f++}else if(T.isHemisphereLight){const y=n.hemi[_];y.direction.setFromMatrixPosition(T.matrixWorld),y.direction.transformDirection(m),_++}}}return{setup:o,setupView:l,state:n}}function pc(i){const e=new B0(i),t=[],n=[];function s(h){c.camera=h,t.length=0,n.length=0}function r(h){t.push(h)}function a(h){n.push(h)}function o(){e.setup(t)}function l(h){e.setupView(t,h)}const c={lightsArray:t,shadowsArray:n,camera:null,lights:e,transmissionRenderTarget:{}};return{init:s,state:c,setupLights:o,setupLightsView:l,pushLight:r,pushShadow:a}}function O0(i){let e=new WeakMap;function t(s,r=0){const a=e.get(s);let o;return a===void 0?(o=new pc(i),e.set(s,[o])):r>=a.length?(o=new pc(i),a.push(o)):o=a[r],o}function n(){e=new WeakMap}return{get:t,dispose:n}}const k0=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,z0=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function G0(i,e,t){let n=new Ko;const s=new Oe,r=new Oe,a=new mt,o=new hu({depthPacking:od}),l=new du,c={},h=t.maxTextureSize,d={[ri]:Yt,[Yt]:ri,[Pt]:Pt},f=new ai({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Oe},radius:{value:4}},vertexShader:k0,fragmentShader:z0}),p=f.clone();p.defines.HORIZONTAL_PASS=1;const g=new Bt;g.setAttribute("position",new rn(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));const _=new ue(g,f),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=Cc;let u=this.type;this.render=function(R,P,C){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||R.length===0)return;const M=i.getRenderTarget(),v=i.getActiveCubeFace(),D=i.getActiveMipmapLevel(),V=i.state;V.setBlending(ni),V.buffers.color.setClear(1,1,1,1),V.buffers.depth.setTest(!0),V.setScissorTest(!1);const z=u!==Fn&&this.type===Fn,J=u===Fn&&this.type!==Fn;for(let X=0,j=R.length;X<j;X++){const ie=R[X],$=ie.shadow;if($===void 0){console.warn("THREE.WebGLShadowMap:",ie,"has no shadow.");continue}if($.autoUpdate===!1&&$.needsUpdate===!1)continue;s.copy($.mapSize);const le=$.getFrameExtents();if(s.multiply(le),r.copy($.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/le.x),s.x=r.x*le.x,$.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/le.y),s.y=r.y*le.y,$.mapSize.y=r.y)),$.map===null||z===!0||J===!0){const Y=this.type!==Fn?{minFilter:fn,magFilter:fn}:{};$.map!==null&&$.map.dispose(),$.map=new Ei(s.x,s.y,Y),$.map.texture.name=ie.name+".shadowMap",$.camera.updateProjectionMatrix()}i.setRenderTarget($.map),i.clear();const U=$.getViewportCount();for(let Y=0;Y<U;Y++){const q=$.getViewport(Y);a.set(r.x*q.x,r.y*q.y,r.x*q.z,r.y*q.w),V.viewport(a),$.updateMatrices(ie,Y),n=$.getFrustum(),y(P,C,$.camera,ie,this.type)}$.isPointLightShadow!==!0&&this.type===Fn&&b($,C),$.needsUpdate=!1}u=this.type,m.needsUpdate=!1,i.setRenderTarget(M,v,D)};function b(R,P){const C=e.update(_);f.defines.VSM_SAMPLES!==R.blurSamples&&(f.defines.VSM_SAMPLES=R.blurSamples,p.defines.VSM_SAMPLES=R.blurSamples,f.needsUpdate=!0,p.needsUpdate=!0),R.mapPass===null&&(R.mapPass=new Ei(s.x,s.y)),f.uniforms.shadow_pass.value=R.map.texture,f.uniforms.resolution.value=R.mapSize,f.uniforms.radius.value=R.radius,i.setRenderTarget(R.mapPass),i.clear(),i.renderBufferDirect(P,null,C,f,_,null),p.uniforms.shadow_pass.value=R.mapPass.texture,p.uniforms.resolution.value=R.mapSize,p.uniforms.radius.value=R.radius,i.setRenderTarget(R.map),i.clear(),i.renderBufferDirect(P,null,C,p,_,null)}function T(R,P,C,M){let v=null;const D=C.isPointLight===!0?R.customDistanceMaterial:R.customDepthMaterial;if(D!==void 0)v=D;else if(v=C.isPointLight===!0?l:o,i.localClippingEnabled&&P.clipShadows===!0&&Array.isArray(P.clippingPlanes)&&P.clippingPlanes.length!==0||P.displacementMap&&P.displacementScale!==0||P.alphaMap&&P.alphaTest>0||P.map&&P.alphaTest>0){const V=v.uuid,z=P.uuid;let J=c[V];J===void 0&&(J={},c[V]=J);let X=J[z];X===void 0&&(X=v.clone(),J[z]=X,P.addEventListener("dispose",I)),v=X}if(v.visible=P.visible,v.wireframe=P.wireframe,M===Fn?v.side=P.shadowSide!==null?P.shadowSide:P.side:v.side=P.shadowSide!==null?P.shadowSide:d[P.side],v.alphaMap=P.alphaMap,v.alphaTest=P.alphaTest,v.map=P.map,v.clipShadows=P.clipShadows,v.clippingPlanes=P.clippingPlanes,v.clipIntersection=P.clipIntersection,v.displacementMap=P.displacementMap,v.displacementScale=P.displacementScale,v.displacementBias=P.displacementBias,v.wireframeLinewidth=P.wireframeLinewidth,v.linewidth=P.linewidth,C.isPointLight===!0&&v.isMeshDistanceMaterial===!0){const V=i.properties.get(v);V.light=C}return v}function y(R,P,C,M,v){if(R.visible===!1)return;if(R.layers.test(P.layers)&&(R.isMesh||R.isLine||R.isPoints)&&(R.castShadow||R.receiveShadow&&v===Fn)&&(!R.frustumCulled||n.intersectsObject(R))){R.modelViewMatrix.multiplyMatrices(C.matrixWorldInverse,R.matrixWorld);const z=e.update(R),J=R.material;if(Array.isArray(J)){const X=z.groups;for(let j=0,ie=X.length;j<ie;j++){const $=X[j],le=J[$.materialIndex];if(le&&le.visible){const U=T(R,le,M,v);R.onBeforeShadow(i,R,P,C,z,U,$),i.renderBufferDirect(C,null,z,U,R,$),R.onAfterShadow(i,R,P,C,z,U,$)}}}else if(J.visible){const X=T(R,J,M,v);R.onBeforeShadow(i,R,P,C,z,X,null),i.renderBufferDirect(C,null,z,X,R,null),R.onAfterShadow(i,R,P,C,z,X,null)}}const V=R.children;for(let z=0,J=V.length;z<J;z++)y(V[z],P,C,M,v)}function I(R){R.target.removeEventListener("dispose",I);for(const C in c){const M=c[C],v=R.target.uuid;v in M&&(M[v].dispose(),delete M[v])}}}const H0={[qa]:$a,[Ya]:ja,[Ka]:Ja,[ss]:Za,[$a]:qa,[ja]:Ya,[Ja]:Ka,[Za]:ss};function V0(i,e){function t(){let N=!1;const fe=new mt;let Z=null;const te=new mt(0,0,0,0);return{setMask:function(_e){Z!==_e&&!N&&(i.colorMask(_e,_e,_e,_e),Z=_e)},setLocked:function(_e){N=_e},setClear:function(_e,ge,ze,Tt,Gt){Gt===!0&&(_e*=Tt,ge*=Tt,ze*=Tt),fe.set(_e,ge,ze,Tt),te.equals(fe)===!1&&(i.clearColor(_e,ge,ze,Tt),te.copy(fe))},reset:function(){N=!1,Z=null,te.set(-1,0,0,0)}}}function n(){let N=!1,fe=!1,Z=null,te=null,_e=null;return{setReversed:function(ge){if(fe!==ge){const ze=e.get("EXT_clip_control");fe?ze.clipControlEXT(ze.LOWER_LEFT_EXT,ze.ZERO_TO_ONE_EXT):ze.clipControlEXT(ze.LOWER_LEFT_EXT,ze.NEGATIVE_ONE_TO_ONE_EXT);const Tt=_e;_e=null,this.setClear(Tt)}fe=ge},getReversed:function(){return fe},setTest:function(ge){ge?de(i.DEPTH_TEST):Le(i.DEPTH_TEST)},setMask:function(ge){Z!==ge&&!N&&(i.depthMask(ge),Z=ge)},setFunc:function(ge){if(fe&&(ge=H0[ge]),te!==ge){switch(ge){case qa:i.depthFunc(i.NEVER);break;case $a:i.depthFunc(i.ALWAYS);break;case Ya:i.depthFunc(i.LESS);break;case ss:i.depthFunc(i.LEQUAL);break;case Ka:i.depthFunc(i.EQUAL);break;case Za:i.depthFunc(i.GEQUAL);break;case ja:i.depthFunc(i.GREATER);break;case Ja:i.depthFunc(i.NOTEQUAL);break;default:i.depthFunc(i.LEQUAL)}te=ge}},setLocked:function(ge){N=ge},setClear:function(ge){_e!==ge&&(fe&&(ge=1-ge),i.clearDepth(ge),_e=ge)},reset:function(){N=!1,Z=null,te=null,_e=null,fe=!1}}}function s(){let N=!1,fe=null,Z=null,te=null,_e=null,ge=null,ze=null,Tt=null,Gt=null;return{setTest:function(ut){N||(ut?de(i.STENCIL_TEST):Le(i.STENCIL_TEST))},setMask:function(ut){fe!==ut&&!N&&(i.stencilMask(ut),fe=ut)},setFunc:function(ut,pn,Rn){(Z!==ut||te!==pn||_e!==Rn)&&(i.stencilFunc(ut,pn,Rn),Z=ut,te=pn,_e=Rn)},setOp:function(ut,pn,Rn){(ge!==ut||ze!==pn||Tt!==Rn)&&(i.stencilOp(ut,pn,Rn),ge=ut,ze=pn,Tt=Rn)},setLocked:function(ut){N=ut},setClear:function(ut){Gt!==ut&&(i.clearStencil(ut),Gt=ut)},reset:function(){N=!1,fe=null,Z=null,te=null,_e=null,ge=null,ze=null,Tt=null,Gt=null}}}const r=new t,a=new n,o=new s,l=new WeakMap,c=new WeakMap;let h={},d={},f=new WeakMap,p=[],g=null,_=!1,m=null,u=null,b=null,T=null,y=null,I=null,R=null,P=new He(0,0,0),C=0,M=!1,v=null,D=null,V=null,z=null,J=null;const X=i.getParameter(i.MAX_COMBINED_TEXTURE_IMAGE_UNITS);let j=!1,ie=0;const $=i.getParameter(i.VERSION);$.indexOf("WebGL")!==-1?(ie=parseFloat(/^WebGL (\d)/.exec($)[1]),j=ie>=1):$.indexOf("OpenGL ES")!==-1&&(ie=parseFloat(/^OpenGL ES (\d)/.exec($)[1]),j=ie>=2);let le=null,U={};const Y=i.getParameter(i.SCISSOR_BOX),q=i.getParameter(i.VIEWPORT),be=new mt().fromArray(Y),G=new mt().fromArray(q);function ne(N,fe,Z,te){const _e=new Uint8Array(4),ge=i.createTexture();i.bindTexture(N,ge),i.texParameteri(N,i.TEXTURE_MIN_FILTER,i.NEAREST),i.texParameteri(N,i.TEXTURE_MAG_FILTER,i.NEAREST);for(let ze=0;ze<Z;ze++)N===i.TEXTURE_3D||N===i.TEXTURE_2D_ARRAY?i.texImage3D(fe,0,i.RGBA,1,1,te,0,i.RGBA,i.UNSIGNED_BYTE,_e):i.texImage2D(fe+ze,0,i.RGBA,1,1,0,i.RGBA,i.UNSIGNED_BYTE,_e);return ge}const ce={};ce[i.TEXTURE_2D]=ne(i.TEXTURE_2D,i.TEXTURE_2D,1),ce[i.TEXTURE_CUBE_MAP]=ne(i.TEXTURE_CUBE_MAP,i.TEXTURE_CUBE_MAP_POSITIVE_X,6),ce[i.TEXTURE_2D_ARRAY]=ne(i.TEXTURE_2D_ARRAY,i.TEXTURE_2D_ARRAY,1,1),ce[i.TEXTURE_3D]=ne(i.TEXTURE_3D,i.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),de(i.DEPTH_TEST),a.setFunc(ss),Te(!1),Ce(cl),de(i.CULL_FACE),L(ni);function de(N){h[N]!==!0&&(i.enable(N),h[N]=!0)}function Le(N){h[N]!==!1&&(i.disable(N),h[N]=!1)}function Ne(N,fe){return d[N]!==fe?(i.bindFramebuffer(N,fe),d[N]=fe,N===i.DRAW_FRAMEBUFFER&&(d[i.FRAMEBUFFER]=fe),N===i.FRAMEBUFFER&&(d[i.DRAW_FRAMEBUFFER]=fe),!0):!1}function Xe(N,fe){let Z=p,te=!1;if(N){Z=f.get(fe),Z===void 0&&(Z=[],f.set(fe,Z));const _e=N.textures;if(Z.length!==_e.length||Z[0]!==i.COLOR_ATTACHMENT0){for(let ge=0,ze=_e.length;ge<ze;ge++)Z[ge]=i.COLOR_ATTACHMENT0+ge;Z.length=_e.length,te=!0}}else Z[0]!==i.BACK&&(Z[0]=i.BACK,te=!0);te&&i.drawBuffers(Z)}function gt(N){return g!==N?(i.useProgram(N),g=N,!0):!1}const Ye={[vi]:i.FUNC_ADD,[Uh]:i.FUNC_SUBTRACT,[Nh]:i.FUNC_REVERSE_SUBTRACT};Ye[Fh]=i.MIN,Ye[Bh]=i.MAX;const bt={[Oh]:i.ZERO,[kh]:i.ONE,[zh]:i.SRC_COLOR,[Wa]:i.SRC_ALPHA,[qh]:i.SRC_ALPHA_SATURATE,[Wh]:i.DST_COLOR,[Hh]:i.DST_ALPHA,[Gh]:i.ONE_MINUS_SRC_COLOR,[Xa]:i.ONE_MINUS_SRC_ALPHA,[Xh]:i.ONE_MINUS_DST_COLOR,[Vh]:i.ONE_MINUS_DST_ALPHA,[$h]:i.CONSTANT_COLOR,[Yh]:i.ONE_MINUS_CONSTANT_COLOR,[Kh]:i.CONSTANT_ALPHA,[Zh]:i.ONE_MINUS_CONSTANT_ALPHA};function L(N,fe,Z,te,_e,ge,ze,Tt,Gt,ut){if(N===ni){_===!0&&(Le(i.BLEND),_=!1);return}if(_===!1&&(de(i.BLEND),_=!0),N!==Dh){if(N!==m||ut!==M){if((u!==vi||y!==vi)&&(i.blendEquation(i.FUNC_ADD),u=vi,y=vi),ut)switch(N){case ts:i.blendFuncSeparate(i.ONE,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Gn:i.blendFunc(i.ONE,i.ONE);break;case hl:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case dl:i.blendFuncSeparate(i.ZERO,i.SRC_COLOR,i.ZERO,i.SRC_ALPHA);break;default:console.error("THREE.WebGLState: Invalid blending: ",N);break}else switch(N){case ts:i.blendFuncSeparate(i.SRC_ALPHA,i.ONE_MINUS_SRC_ALPHA,i.ONE,i.ONE_MINUS_SRC_ALPHA);break;case Gn:i.blendFunc(i.SRC_ALPHA,i.ONE);break;case hl:i.blendFuncSeparate(i.ZERO,i.ONE_MINUS_SRC_COLOR,i.ZERO,i.ONE);break;case dl:i.blendFunc(i.ZERO,i.SRC_COLOR);break;default:console.error("THREE.WebGLState: Invalid blending: ",N);break}b=null,T=null,I=null,R=null,P.set(0,0,0),C=0,m=N,M=ut}return}_e=_e||fe,ge=ge||Z,ze=ze||te,(fe!==u||_e!==y)&&(i.blendEquationSeparate(Ye[fe],Ye[_e]),u=fe,y=_e),(Z!==b||te!==T||ge!==I||ze!==R)&&(i.blendFuncSeparate(bt[Z],bt[te],bt[ge],bt[ze]),b=Z,T=te,I=ge,R=ze),(Tt.equals(P)===!1||Gt!==C)&&(i.blendColor(Tt.r,Tt.g,Tt.b,Gt),P.copy(Tt),C=Gt),m=N,M=!1}function Ue(N,fe){N.side===Pt?Le(i.CULL_FACE):de(i.CULL_FACE);let Z=N.side===Yt;fe&&(Z=!Z),Te(Z),N.blending===ts&&N.transparent===!1?L(ni):L(N.blending,N.blendEquation,N.blendSrc,N.blendDst,N.blendEquationAlpha,N.blendSrcAlpha,N.blendDstAlpha,N.blendColor,N.blendAlpha,N.premultipliedAlpha),a.setFunc(N.depthFunc),a.setTest(N.depthTest),a.setMask(N.depthWrite),r.setMask(N.colorWrite);const te=N.stencilWrite;o.setTest(te),te&&(o.setMask(N.stencilWriteMask),o.setFunc(N.stencilFunc,N.stencilRef,N.stencilFuncMask),o.setOp(N.stencilFail,N.stencilZFail,N.stencilZPass)),nt(N.polygonOffset,N.polygonOffsetFactor,N.polygonOffsetUnits),N.alphaToCoverage===!0?de(i.SAMPLE_ALPHA_TO_COVERAGE):Le(i.SAMPLE_ALPHA_TO_COVERAGE)}function Te(N){v!==N&&(N?i.frontFace(i.CW):i.frontFace(i.CCW),v=N)}function Ce(N){N!==Lh?(de(i.CULL_FACE),N!==D&&(N===cl?i.cullFace(i.BACK):N===Ih?i.cullFace(i.FRONT):i.cullFace(i.FRONT_AND_BACK))):Le(i.CULL_FACE),D=N}function Ee(N){N!==V&&(j&&i.lineWidth(N),V=N)}function nt(N,fe,Z){N?(de(i.POLYGON_OFFSET_FILL),(z!==fe||J!==Z)&&(i.polygonOffset(fe,Z),z=fe,J=Z)):Le(i.POLYGON_OFFSET_FILL)}function we(N){N?de(i.SCISSOR_TEST):Le(i.SCISSOR_TEST)}function w(N){N===void 0&&(N=i.TEXTURE0+X-1),le!==N&&(i.activeTexture(N),le=N)}function x(N,fe,Z){Z===void 0&&(le===null?Z=i.TEXTURE0+X-1:Z=le);let te=U[Z];te===void 0&&(te={type:void 0,texture:void 0},U[Z]=te),(te.type!==N||te.texture!==fe)&&(le!==Z&&(i.activeTexture(Z),le=Z),i.bindTexture(N,fe||ce[N]),te.type=N,te.texture=fe)}function O(){const N=U[le];N!==void 0&&N.type!==void 0&&(i.bindTexture(N.type,null),N.type=void 0,N.texture=void 0)}function ee(){try{i.compressedTexImage2D.apply(i,arguments)}catch(N){console.error("THREE.WebGLState:",N)}}function se(){try{i.compressedTexImage3D.apply(i,arguments)}catch(N){console.error("THREE.WebGLState:",N)}}function Q(){try{i.texSubImage2D.apply(i,arguments)}catch(N){console.error("THREE.WebGLState:",N)}}function Ae(){try{i.texSubImage3D.apply(i,arguments)}catch(N){console.error("THREE.WebGLState:",N)}}function me(){try{i.compressedTexSubImage2D.apply(i,arguments)}catch(N){console.error("THREE.WebGLState:",N)}}function xe(){try{i.compressedTexSubImage3D.apply(i,arguments)}catch(N){console.error("THREE.WebGLState:",N)}}function et(){try{i.texStorage2D.apply(i,arguments)}catch(N){console.error("THREE.WebGLState:",N)}}function oe(){try{i.texStorage3D.apply(i,arguments)}catch(N){console.error("THREE.WebGLState:",N)}}function ye(){try{i.texImage2D.apply(i,arguments)}catch(N){console.error("THREE.WebGLState:",N)}}function De(){try{i.texImage3D.apply(i,arguments)}catch(N){console.error("THREE.WebGLState:",N)}}function Fe(N){be.equals(N)===!1&&(i.scissor(N.x,N.y,N.z,N.w),be.copy(N))}function Me(N){G.equals(N)===!1&&(i.viewport(N.x,N.y,N.z,N.w),G.copy(N))}function je(N,fe){let Z=c.get(fe);Z===void 0&&(Z=new WeakMap,c.set(fe,Z));let te=Z.get(N);te===void 0&&(te=i.getUniformBlockIndex(fe,N.name),Z.set(N,te))}function Ve(N,fe){const te=c.get(fe).get(N);l.get(fe)!==te&&(i.uniformBlockBinding(fe,te,N.__bindingPointIndex),l.set(fe,te))}function xt(){i.disable(i.BLEND),i.disable(i.CULL_FACE),i.disable(i.DEPTH_TEST),i.disable(i.POLYGON_OFFSET_FILL),i.disable(i.SCISSOR_TEST),i.disable(i.STENCIL_TEST),i.disable(i.SAMPLE_ALPHA_TO_COVERAGE),i.blendEquation(i.FUNC_ADD),i.blendFunc(i.ONE,i.ZERO),i.blendFuncSeparate(i.ONE,i.ZERO,i.ONE,i.ZERO),i.blendColor(0,0,0,0),i.colorMask(!0,!0,!0,!0),i.clearColor(0,0,0,0),i.depthMask(!0),i.depthFunc(i.LESS),a.setReversed(!1),i.clearDepth(1),i.stencilMask(4294967295),i.stencilFunc(i.ALWAYS,0,4294967295),i.stencilOp(i.KEEP,i.KEEP,i.KEEP),i.clearStencil(0),i.cullFace(i.BACK),i.frontFace(i.CCW),i.polygonOffset(0,0),i.activeTexture(i.TEXTURE0),i.bindFramebuffer(i.FRAMEBUFFER,null),i.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),i.bindFramebuffer(i.READ_FRAMEBUFFER,null),i.useProgram(null),i.lineWidth(1),i.scissor(0,0,i.canvas.width,i.canvas.height),i.viewport(0,0,i.canvas.width,i.canvas.height),h={},le=null,U={},d={},f=new WeakMap,p=[],g=null,_=!1,m=null,u=null,b=null,T=null,y=null,I=null,R=null,P=new He(0,0,0),C=0,M=!1,v=null,D=null,V=null,z=null,J=null,be.set(0,0,i.canvas.width,i.canvas.height),G.set(0,0,i.canvas.width,i.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:de,disable:Le,bindFramebuffer:Ne,drawBuffers:Xe,useProgram:gt,setBlending:L,setMaterial:Ue,setFlipSided:Te,setCullFace:Ce,setLineWidth:Ee,setPolygonOffset:nt,setScissorTest:we,activeTexture:w,bindTexture:x,unbindTexture:O,compressedTexImage2D:ee,compressedTexImage3D:se,texImage2D:ye,texImage3D:De,updateUBOMapping:je,uniformBlockBinding:Ve,texStorage2D:et,texStorage3D:oe,texSubImage2D:Q,texSubImage3D:Ae,compressedTexSubImage2D:me,compressedTexSubImage3D:xe,scissor:Fe,viewport:Me,reset:xt}}function W0(i,e,t,n,s,r,a){const o=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Oe,h=new WeakMap;let d;const f=new WeakMap;let p=!1;try{p=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function g(w,x){return p?new OffscreenCanvas(w,x):Gr("canvas")}function _(w,x,O){let ee=1;const se=we(w);if((se.width>O||se.height>O)&&(ee=O/Math.max(se.width,se.height)),ee<1)if(typeof HTMLImageElement<"u"&&w instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&w instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&w instanceof ImageBitmap||typeof VideoFrame<"u"&&w instanceof VideoFrame){const Q=Math.floor(ee*se.width),Ae=Math.floor(ee*se.height);d===void 0&&(d=g(Q,Ae));const me=x?g(Q,Ae):d;return me.width=Q,me.height=Ae,me.getContext("2d").drawImage(w,0,0,Q,Ae),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+se.width+"x"+se.height+") to ("+Q+"x"+Ae+")."),me}else return"data"in w&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+se.width+"x"+se.height+")."),w;return w}function m(w){return w.generateMipmaps}function u(w){i.generateMipmap(w)}function b(w){return w.isWebGLCubeRenderTarget?i.TEXTURE_CUBE_MAP:w.isWebGL3DRenderTarget?i.TEXTURE_3D:w.isWebGLArrayRenderTarget||w.isCompressedArrayTexture?i.TEXTURE_2D_ARRAY:i.TEXTURE_2D}function T(w,x,O,ee,se=!1){if(w!==null){if(i[w]!==void 0)return i[w];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+w+"'")}let Q=x;if(x===i.RED&&(O===i.FLOAT&&(Q=i.R32F),O===i.HALF_FLOAT&&(Q=i.R16F),O===i.UNSIGNED_BYTE&&(Q=i.R8)),x===i.RED_INTEGER&&(O===i.UNSIGNED_BYTE&&(Q=i.R8UI),O===i.UNSIGNED_SHORT&&(Q=i.R16UI),O===i.UNSIGNED_INT&&(Q=i.R32UI),O===i.BYTE&&(Q=i.R8I),O===i.SHORT&&(Q=i.R16I),O===i.INT&&(Q=i.R32I)),x===i.RG&&(O===i.FLOAT&&(Q=i.RG32F),O===i.HALF_FLOAT&&(Q=i.RG16F),O===i.UNSIGNED_BYTE&&(Q=i.RG8)),x===i.RG_INTEGER&&(O===i.UNSIGNED_BYTE&&(Q=i.RG8UI),O===i.UNSIGNED_SHORT&&(Q=i.RG16UI),O===i.UNSIGNED_INT&&(Q=i.RG32UI),O===i.BYTE&&(Q=i.RG8I),O===i.SHORT&&(Q=i.RG16I),O===i.INT&&(Q=i.RG32I)),x===i.RGB_INTEGER&&(O===i.UNSIGNED_BYTE&&(Q=i.RGB8UI),O===i.UNSIGNED_SHORT&&(Q=i.RGB16UI),O===i.UNSIGNED_INT&&(Q=i.RGB32UI),O===i.BYTE&&(Q=i.RGB8I),O===i.SHORT&&(Q=i.RGB16I),O===i.INT&&(Q=i.RGB32I)),x===i.RGBA_INTEGER&&(O===i.UNSIGNED_BYTE&&(Q=i.RGBA8UI),O===i.UNSIGNED_SHORT&&(Q=i.RGBA16UI),O===i.UNSIGNED_INT&&(Q=i.RGBA32UI),O===i.BYTE&&(Q=i.RGBA8I),O===i.SHORT&&(Q=i.RGBA16I),O===i.INT&&(Q=i.RGBA32I)),x===i.RGB&&O===i.UNSIGNED_INT_5_9_9_9_REV&&(Q=i.RGB9_E5),x===i.RGBA){const Ae=se?kr:at.getTransfer(ee);O===i.FLOAT&&(Q=i.RGBA32F),O===i.HALF_FLOAT&&(Q=i.RGBA16F),O===i.UNSIGNED_BYTE&&(Q=Ae===pt?i.SRGB8_ALPHA8:i.RGBA8),O===i.UNSIGNED_SHORT_4_4_4_4&&(Q=i.RGBA4),O===i.UNSIGNED_SHORT_5_5_5_1&&(Q=i.RGB5_A1)}return(Q===i.R16F||Q===i.R32F||Q===i.RG16F||Q===i.RG32F||Q===i.RGBA16F||Q===i.RGBA32F)&&e.get("EXT_color_buffer_float"),Q}function y(w,x){let O;return w?x===null||x===Si||x===os?O=i.DEPTH24_STENCIL8:x===Bn?O=i.DEPTH32F_STENCIL8:x===Bs&&(O=i.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):x===null||x===Si||x===os?O=i.DEPTH_COMPONENT24:x===Bn?O=i.DEPTH_COMPONENT32F:x===Bs&&(O=i.DEPTH_COMPONENT16),O}function I(w,x){return m(w)===!0||w.isFramebufferTexture&&w.minFilter!==fn&&w.minFilter!==Tn?Math.log2(Math.max(x.width,x.height))+1:w.mipmaps!==void 0&&w.mipmaps.length>0?w.mipmaps.length:w.isCompressedTexture&&Array.isArray(w.image)?x.mipmaps.length:1}function R(w){const x=w.target;x.removeEventListener("dispose",R),C(x),x.isVideoTexture&&h.delete(x)}function P(w){const x=w.target;x.removeEventListener("dispose",P),v(x)}function C(w){const x=n.get(w);if(x.__webglInit===void 0)return;const O=w.source,ee=f.get(O);if(ee){const se=ee[x.__cacheKey];se.usedTimes--,se.usedTimes===0&&M(w),Object.keys(ee).length===0&&f.delete(O)}n.remove(w)}function M(w){const x=n.get(w);i.deleteTexture(x.__webglTexture);const O=w.source,ee=f.get(O);delete ee[x.__cacheKey],a.memory.textures--}function v(w){const x=n.get(w);if(w.depthTexture&&(w.depthTexture.dispose(),n.remove(w.depthTexture)),w.isWebGLCubeRenderTarget)for(let ee=0;ee<6;ee++){if(Array.isArray(x.__webglFramebuffer[ee]))for(let se=0;se<x.__webglFramebuffer[ee].length;se++)i.deleteFramebuffer(x.__webglFramebuffer[ee][se]);else i.deleteFramebuffer(x.__webglFramebuffer[ee]);x.__webglDepthbuffer&&i.deleteRenderbuffer(x.__webglDepthbuffer[ee])}else{if(Array.isArray(x.__webglFramebuffer))for(let ee=0;ee<x.__webglFramebuffer.length;ee++)i.deleteFramebuffer(x.__webglFramebuffer[ee]);else i.deleteFramebuffer(x.__webglFramebuffer);if(x.__webglDepthbuffer&&i.deleteRenderbuffer(x.__webglDepthbuffer),x.__webglMultisampledFramebuffer&&i.deleteFramebuffer(x.__webglMultisampledFramebuffer),x.__webglColorRenderbuffer)for(let ee=0;ee<x.__webglColorRenderbuffer.length;ee++)x.__webglColorRenderbuffer[ee]&&i.deleteRenderbuffer(x.__webglColorRenderbuffer[ee]);x.__webglDepthRenderbuffer&&i.deleteRenderbuffer(x.__webglDepthRenderbuffer)}const O=w.textures;for(let ee=0,se=O.length;ee<se;ee++){const Q=n.get(O[ee]);Q.__webglTexture&&(i.deleteTexture(Q.__webglTexture),a.memory.textures--),n.remove(O[ee])}n.remove(w)}let D=0;function V(){D=0}function z(){const w=D;return w>=s.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+w+" texture units while this GPU supports only "+s.maxTextures),D+=1,w}function J(w){const x=[];return x.push(w.wrapS),x.push(w.wrapT),x.push(w.wrapR||0),x.push(w.magFilter),x.push(w.minFilter),x.push(w.anisotropy),x.push(w.internalFormat),x.push(w.format),x.push(w.type),x.push(w.generateMipmaps),x.push(w.premultiplyAlpha),x.push(w.flipY),x.push(w.unpackAlignment),x.push(w.colorSpace),x.join()}function X(w,x){const O=n.get(w);if(w.isVideoTexture&&Ee(w),w.isRenderTargetTexture===!1&&w.version>0&&O.__version!==w.version){const ee=w.image;if(ee===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if(ee.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{G(O,w,x);return}}t.bindTexture(i.TEXTURE_2D,O.__webglTexture,i.TEXTURE0+x)}function j(w,x){const O=n.get(w);if(w.version>0&&O.__version!==w.version){G(O,w,x);return}t.bindTexture(i.TEXTURE_2D_ARRAY,O.__webglTexture,i.TEXTURE0+x)}function ie(w,x){const O=n.get(w);if(w.version>0&&O.__version!==w.version){G(O,w,x);return}t.bindTexture(i.TEXTURE_3D,O.__webglTexture,i.TEXTURE0+x)}function $(w,x){const O=n.get(w);if(w.version>0&&O.__version!==w.version){ne(O,w,x);return}t.bindTexture(i.TEXTURE_CUBE_MAP,O.__webglTexture,i.TEXTURE0+x)}const le={[Fs]:i.REPEAT,[yi]:i.CLAMP_TO_EDGE,[to]:i.MIRRORED_REPEAT},U={[fn]:i.NEAREST,[rd]:i.NEAREST_MIPMAP_NEAREST,[Rs]:i.NEAREST_MIPMAP_LINEAR,[Tn]:i.LINEAR,[ia]:i.LINEAR_MIPMAP_NEAREST,[ti]:i.LINEAR_MIPMAP_LINEAR},Y={[cd]:i.NEVER,[md]:i.ALWAYS,[hd]:i.LESS,[Vc]:i.LEQUAL,[dd]:i.EQUAL,[pd]:i.GEQUAL,[ud]:i.GREATER,[fd]:i.NOTEQUAL};function q(w,x){if(x.type===Bn&&e.has("OES_texture_float_linear")===!1&&(x.magFilter===Tn||x.magFilter===ia||x.magFilter===Rs||x.magFilter===ti||x.minFilter===Tn||x.minFilter===ia||x.minFilter===Rs||x.minFilter===ti)&&console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),i.texParameteri(w,i.TEXTURE_WRAP_S,le[x.wrapS]),i.texParameteri(w,i.TEXTURE_WRAP_T,le[x.wrapT]),(w===i.TEXTURE_3D||w===i.TEXTURE_2D_ARRAY)&&i.texParameteri(w,i.TEXTURE_WRAP_R,le[x.wrapR]),i.texParameteri(w,i.TEXTURE_MAG_FILTER,U[x.magFilter]),i.texParameteri(w,i.TEXTURE_MIN_FILTER,U[x.minFilter]),x.compareFunction&&(i.texParameteri(w,i.TEXTURE_COMPARE_MODE,i.COMPARE_REF_TO_TEXTURE),i.texParameteri(w,i.TEXTURE_COMPARE_FUNC,Y[x.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(x.magFilter===fn||x.minFilter!==Rs&&x.minFilter!==ti||x.type===Bn&&e.has("OES_texture_float_linear")===!1)return;if(x.anisotropy>1||n.get(x).__currentAnisotropy){const O=e.get("EXT_texture_filter_anisotropic");i.texParameterf(w,O.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(x.anisotropy,s.getMaxAnisotropy())),n.get(x).__currentAnisotropy=x.anisotropy}}}function be(w,x){let O=!1;w.__webglInit===void 0&&(w.__webglInit=!0,x.addEventListener("dispose",R));const ee=x.source;let se=f.get(ee);se===void 0&&(se={},f.set(ee,se));const Q=J(x);if(Q!==w.__cacheKey){se[Q]===void 0&&(se[Q]={texture:i.createTexture(),usedTimes:0},a.memory.textures++,O=!0),se[Q].usedTimes++;const Ae=se[w.__cacheKey];Ae!==void 0&&(se[w.__cacheKey].usedTimes--,Ae.usedTimes===0&&M(x)),w.__cacheKey=Q,w.__webglTexture=se[Q].texture}return O}function G(w,x,O){let ee=i.TEXTURE_2D;(x.isDataArrayTexture||x.isCompressedArrayTexture)&&(ee=i.TEXTURE_2D_ARRAY),x.isData3DTexture&&(ee=i.TEXTURE_3D);const se=be(w,x),Q=x.source;t.bindTexture(ee,w.__webglTexture,i.TEXTURE0+O);const Ae=n.get(Q);if(Q.version!==Ae.__version||se===!0){t.activeTexture(i.TEXTURE0+O);const me=at.getPrimaries(at.workingColorSpace),xe=x.colorSpace===ei?null:at.getPrimaries(x.colorSpace),et=x.colorSpace===ei||me===xe?i.NONE:i.BROWSER_DEFAULT_WEBGL;i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,x.flipY),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,x.premultiplyAlpha),i.pixelStorei(i.UNPACK_ALIGNMENT,x.unpackAlignment),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,et);let oe=_(x.image,!1,s.maxTextureSize);oe=nt(x,oe);const ye=r.convert(x.format,x.colorSpace),De=r.convert(x.type);let Fe=T(x.internalFormat,ye,De,x.colorSpace,x.isVideoTexture);q(ee,x);let Me;const je=x.mipmaps,Ve=x.isVideoTexture!==!0,xt=Ae.__version===void 0||se===!0,N=Q.dataReady,fe=I(x,oe);if(x.isDepthTexture)Fe=y(x.format===ls,x.type),xt&&(Ve?t.texStorage2D(i.TEXTURE_2D,1,Fe,oe.width,oe.height):t.texImage2D(i.TEXTURE_2D,0,Fe,oe.width,oe.height,0,ye,De,null));else if(x.isDataTexture)if(je.length>0){Ve&&xt&&t.texStorage2D(i.TEXTURE_2D,fe,Fe,je[0].width,je[0].height);for(let Z=0,te=je.length;Z<te;Z++)Me=je[Z],Ve?N&&t.texSubImage2D(i.TEXTURE_2D,Z,0,0,Me.width,Me.height,ye,De,Me.data):t.texImage2D(i.TEXTURE_2D,Z,Fe,Me.width,Me.height,0,ye,De,Me.data);x.generateMipmaps=!1}else Ve?(xt&&t.texStorage2D(i.TEXTURE_2D,fe,Fe,oe.width,oe.height),N&&t.texSubImage2D(i.TEXTURE_2D,0,0,0,oe.width,oe.height,ye,De,oe.data)):t.texImage2D(i.TEXTURE_2D,0,Fe,oe.width,oe.height,0,ye,De,oe.data);else if(x.isCompressedTexture)if(x.isCompressedArrayTexture){Ve&&xt&&t.texStorage3D(i.TEXTURE_2D_ARRAY,fe,Fe,je[0].width,je[0].height,oe.depth);for(let Z=0,te=je.length;Z<te;Z++)if(Me=je[Z],x.format!==yn)if(ye!==null)if(Ve){if(N)if(x.layerUpdates.size>0){const _e=Wl(Me.width,Me.height,x.format,x.type);for(const ge of x.layerUpdates){const ze=Me.data.subarray(ge*_e/Me.data.BYTES_PER_ELEMENT,(ge+1)*_e/Me.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,Z,0,0,ge,Me.width,Me.height,1,ye,ze)}x.clearLayerUpdates()}else t.compressedTexSubImage3D(i.TEXTURE_2D_ARRAY,Z,0,0,0,Me.width,Me.height,oe.depth,ye,Me.data)}else t.compressedTexImage3D(i.TEXTURE_2D_ARRAY,Z,Fe,Me.width,Me.height,oe.depth,0,Me.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else Ve?N&&t.texSubImage3D(i.TEXTURE_2D_ARRAY,Z,0,0,0,Me.width,Me.height,oe.depth,ye,De,Me.data):t.texImage3D(i.TEXTURE_2D_ARRAY,Z,Fe,Me.width,Me.height,oe.depth,0,ye,De,Me.data)}else{Ve&&xt&&t.texStorage2D(i.TEXTURE_2D,fe,Fe,je[0].width,je[0].height);for(let Z=0,te=je.length;Z<te;Z++)Me=je[Z],x.format!==yn?ye!==null?Ve?N&&t.compressedTexSubImage2D(i.TEXTURE_2D,Z,0,0,Me.width,Me.height,ye,Me.data):t.compressedTexImage2D(i.TEXTURE_2D,Z,Fe,Me.width,Me.height,0,Me.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):Ve?N&&t.texSubImage2D(i.TEXTURE_2D,Z,0,0,Me.width,Me.height,ye,De,Me.data):t.texImage2D(i.TEXTURE_2D,Z,Fe,Me.width,Me.height,0,ye,De,Me.data)}else if(x.isDataArrayTexture)if(Ve){if(xt&&t.texStorage3D(i.TEXTURE_2D_ARRAY,fe,Fe,oe.width,oe.height,oe.depth),N)if(x.layerUpdates.size>0){const Z=Wl(oe.width,oe.height,x.format,x.type);for(const te of x.layerUpdates){const _e=oe.data.subarray(te*Z/oe.data.BYTES_PER_ELEMENT,(te+1)*Z/oe.data.BYTES_PER_ELEMENT);t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,te,oe.width,oe.height,1,ye,De,_e)}x.clearLayerUpdates()}else t.texSubImage3D(i.TEXTURE_2D_ARRAY,0,0,0,0,oe.width,oe.height,oe.depth,ye,De,oe.data)}else t.texImage3D(i.TEXTURE_2D_ARRAY,0,Fe,oe.width,oe.height,oe.depth,0,ye,De,oe.data);else if(x.isData3DTexture)Ve?(xt&&t.texStorage3D(i.TEXTURE_3D,fe,Fe,oe.width,oe.height,oe.depth),N&&t.texSubImage3D(i.TEXTURE_3D,0,0,0,0,oe.width,oe.height,oe.depth,ye,De,oe.data)):t.texImage3D(i.TEXTURE_3D,0,Fe,oe.width,oe.height,oe.depth,0,ye,De,oe.data);else if(x.isFramebufferTexture){if(xt)if(Ve)t.texStorage2D(i.TEXTURE_2D,fe,Fe,oe.width,oe.height);else{let Z=oe.width,te=oe.height;for(let _e=0;_e<fe;_e++)t.texImage2D(i.TEXTURE_2D,_e,Fe,Z,te,0,ye,De,null),Z>>=1,te>>=1}}else if(je.length>0){if(Ve&&xt){const Z=we(je[0]);t.texStorage2D(i.TEXTURE_2D,fe,Fe,Z.width,Z.height)}for(let Z=0,te=je.length;Z<te;Z++)Me=je[Z],Ve?N&&t.texSubImage2D(i.TEXTURE_2D,Z,0,0,ye,De,Me):t.texImage2D(i.TEXTURE_2D,Z,Fe,ye,De,Me);x.generateMipmaps=!1}else if(Ve){if(xt){const Z=we(oe);t.texStorage2D(i.TEXTURE_2D,fe,Fe,Z.width,Z.height)}N&&t.texSubImage2D(i.TEXTURE_2D,0,0,0,ye,De,oe)}else t.texImage2D(i.TEXTURE_2D,0,Fe,ye,De,oe);m(x)&&u(ee),Ae.__version=Q.version,x.onUpdate&&x.onUpdate(x)}w.__version=x.version}function ne(w,x,O){if(x.image.length!==6)return;const ee=be(w,x),se=x.source;t.bindTexture(i.TEXTURE_CUBE_MAP,w.__webglTexture,i.TEXTURE0+O);const Q=n.get(se);if(se.version!==Q.__version||ee===!0){t.activeTexture(i.TEXTURE0+O);const Ae=at.getPrimaries(at.workingColorSpace),me=x.colorSpace===ei?null:at.getPrimaries(x.colorSpace),xe=x.colorSpace===ei||Ae===me?i.NONE:i.BROWSER_DEFAULT_WEBGL;i.pixelStorei(i.UNPACK_FLIP_Y_WEBGL,x.flipY),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,x.premultiplyAlpha),i.pixelStorei(i.UNPACK_ALIGNMENT,x.unpackAlignment),i.pixelStorei(i.UNPACK_COLORSPACE_CONVERSION_WEBGL,xe);const et=x.isCompressedTexture||x.image[0].isCompressedTexture,oe=x.image[0]&&x.image[0].isDataTexture,ye=[];for(let te=0;te<6;te++)!et&&!oe?ye[te]=_(x.image[te],!0,s.maxCubemapSize):ye[te]=oe?x.image[te].image:x.image[te],ye[te]=nt(x,ye[te]);const De=ye[0],Fe=r.convert(x.format,x.colorSpace),Me=r.convert(x.type),je=T(x.internalFormat,Fe,Me,x.colorSpace),Ve=x.isVideoTexture!==!0,xt=Q.__version===void 0||ee===!0,N=se.dataReady;let fe=I(x,De);q(i.TEXTURE_CUBE_MAP,x);let Z;if(et){Ve&&xt&&t.texStorage2D(i.TEXTURE_CUBE_MAP,fe,je,De.width,De.height);for(let te=0;te<6;te++){Z=ye[te].mipmaps;for(let _e=0;_e<Z.length;_e++){const ge=Z[_e];x.format!==yn?Fe!==null?Ve?N&&t.compressedTexSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,_e,0,0,ge.width,ge.height,Fe,ge.data):t.compressedTexImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,_e,je,ge.width,ge.height,0,ge.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Ve?N&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,_e,0,0,ge.width,ge.height,Fe,Me,ge.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,_e,je,ge.width,ge.height,0,Fe,Me,ge.data)}}}else{if(Z=x.mipmaps,Ve&&xt){Z.length>0&&fe++;const te=we(ye[0]);t.texStorage2D(i.TEXTURE_CUBE_MAP,fe,je,te.width,te.height)}for(let te=0;te<6;te++)if(oe){Ve?N&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,0,0,0,ye[te].width,ye[te].height,Fe,Me,ye[te].data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,0,je,ye[te].width,ye[te].height,0,Fe,Me,ye[te].data);for(let _e=0;_e<Z.length;_e++){const ze=Z[_e].image[te].image;Ve?N&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,_e+1,0,0,ze.width,ze.height,Fe,Me,ze.data):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,_e+1,je,ze.width,ze.height,0,Fe,Me,ze.data)}}else{Ve?N&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,0,0,0,Fe,Me,ye[te]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,0,je,Fe,Me,ye[te]);for(let _e=0;_e<Z.length;_e++){const ge=Z[_e];Ve?N&&t.texSubImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,_e+1,0,0,Fe,Me,ge.image[te]):t.texImage2D(i.TEXTURE_CUBE_MAP_POSITIVE_X+te,_e+1,je,Fe,Me,ge.image[te])}}}m(x)&&u(i.TEXTURE_CUBE_MAP),Q.__version=se.version,x.onUpdate&&x.onUpdate(x)}w.__version=x.version}function ce(w,x,O,ee,se,Q){const Ae=r.convert(O.format,O.colorSpace),me=r.convert(O.type),xe=T(O.internalFormat,Ae,me,O.colorSpace),et=n.get(x),oe=n.get(O);if(oe.__renderTarget=x,!et.__hasExternalTextures){const ye=Math.max(1,x.width>>Q),De=Math.max(1,x.height>>Q);se===i.TEXTURE_3D||se===i.TEXTURE_2D_ARRAY?t.texImage3D(se,Q,xe,ye,De,x.depth,0,Ae,me,null):t.texImage2D(se,Q,xe,ye,De,0,Ae,me,null)}t.bindFramebuffer(i.FRAMEBUFFER,w),Ce(x)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,ee,se,oe.__webglTexture,0,Te(x)):(se===i.TEXTURE_2D||se>=i.TEXTURE_CUBE_MAP_POSITIVE_X&&se<=i.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&i.framebufferTexture2D(i.FRAMEBUFFER,ee,se,oe.__webglTexture,Q),t.bindFramebuffer(i.FRAMEBUFFER,null)}function de(w,x,O){if(i.bindRenderbuffer(i.RENDERBUFFER,w),x.depthBuffer){const ee=x.depthTexture,se=ee&&ee.isDepthTexture?ee.type:null,Q=y(x.stencilBuffer,se),Ae=x.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,me=Te(x);Ce(x)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,me,Q,x.width,x.height):O?i.renderbufferStorageMultisample(i.RENDERBUFFER,me,Q,x.width,x.height):i.renderbufferStorage(i.RENDERBUFFER,Q,x.width,x.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,Ae,i.RENDERBUFFER,w)}else{const ee=x.textures;for(let se=0;se<ee.length;se++){const Q=ee[se],Ae=r.convert(Q.format,Q.colorSpace),me=r.convert(Q.type),xe=T(Q.internalFormat,Ae,me,Q.colorSpace),et=Te(x);O&&Ce(x)===!1?i.renderbufferStorageMultisample(i.RENDERBUFFER,et,xe,x.width,x.height):Ce(x)?o.renderbufferStorageMultisampleEXT(i.RENDERBUFFER,et,xe,x.width,x.height):i.renderbufferStorage(i.RENDERBUFFER,xe,x.width,x.height)}}i.bindRenderbuffer(i.RENDERBUFFER,null)}function Le(w,x){if(x&&x.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(t.bindFramebuffer(i.FRAMEBUFFER,w),!(x.depthTexture&&x.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");const ee=n.get(x.depthTexture);ee.__renderTarget=x,(!ee.__webglTexture||x.depthTexture.image.width!==x.width||x.depthTexture.image.height!==x.height)&&(x.depthTexture.image.width=x.width,x.depthTexture.image.height=x.height,x.depthTexture.needsUpdate=!0),X(x.depthTexture,0);const se=ee.__webglTexture,Q=Te(x);if(x.depthTexture.format===ns)Ce(x)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,i.DEPTH_ATTACHMENT,i.TEXTURE_2D,se,0,Q):i.framebufferTexture2D(i.FRAMEBUFFER,i.DEPTH_ATTACHMENT,i.TEXTURE_2D,se,0);else if(x.depthTexture.format===ls)Ce(x)?o.framebufferTexture2DMultisampleEXT(i.FRAMEBUFFER,i.DEPTH_STENCIL_ATTACHMENT,i.TEXTURE_2D,se,0,Q):i.framebufferTexture2D(i.FRAMEBUFFER,i.DEPTH_STENCIL_ATTACHMENT,i.TEXTURE_2D,se,0);else throw new Error("Unknown depthTexture format")}function Ne(w){const x=n.get(w),O=w.isWebGLCubeRenderTarget===!0;if(x.__boundDepthTexture!==w.depthTexture){const ee=w.depthTexture;if(x.__depthDisposeCallback&&x.__depthDisposeCallback(),ee){const se=()=>{delete x.__boundDepthTexture,delete x.__depthDisposeCallback,ee.removeEventListener("dispose",se)};ee.addEventListener("dispose",se),x.__depthDisposeCallback=se}x.__boundDepthTexture=ee}if(w.depthTexture&&!x.__autoAllocateDepthBuffer){if(O)throw new Error("target.depthTexture not supported in Cube render targets");Le(x.__webglFramebuffer,w)}else if(O){x.__webglDepthbuffer=[];for(let ee=0;ee<6;ee++)if(t.bindFramebuffer(i.FRAMEBUFFER,x.__webglFramebuffer[ee]),x.__webglDepthbuffer[ee]===void 0)x.__webglDepthbuffer[ee]=i.createRenderbuffer(),de(x.__webglDepthbuffer[ee],w,!1);else{const se=w.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,Q=x.__webglDepthbuffer[ee];i.bindRenderbuffer(i.RENDERBUFFER,Q),i.framebufferRenderbuffer(i.FRAMEBUFFER,se,i.RENDERBUFFER,Q)}}else if(t.bindFramebuffer(i.FRAMEBUFFER,x.__webglFramebuffer),x.__webglDepthbuffer===void 0)x.__webglDepthbuffer=i.createRenderbuffer(),de(x.__webglDepthbuffer,w,!1);else{const ee=w.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,se=x.__webglDepthbuffer;i.bindRenderbuffer(i.RENDERBUFFER,se),i.framebufferRenderbuffer(i.FRAMEBUFFER,ee,i.RENDERBUFFER,se)}t.bindFramebuffer(i.FRAMEBUFFER,null)}function Xe(w,x,O){const ee=n.get(w);x!==void 0&&ce(ee.__webglFramebuffer,w,w.texture,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,0),O!==void 0&&Ne(w)}function gt(w){const x=w.texture,O=n.get(w),ee=n.get(x);w.addEventListener("dispose",P);const se=w.textures,Q=w.isWebGLCubeRenderTarget===!0,Ae=se.length>1;if(Ae||(ee.__webglTexture===void 0&&(ee.__webglTexture=i.createTexture()),ee.__version=x.version,a.memory.textures++),Q){O.__webglFramebuffer=[];for(let me=0;me<6;me++)if(x.mipmaps&&x.mipmaps.length>0){O.__webglFramebuffer[me]=[];for(let xe=0;xe<x.mipmaps.length;xe++)O.__webglFramebuffer[me][xe]=i.createFramebuffer()}else O.__webglFramebuffer[me]=i.createFramebuffer()}else{if(x.mipmaps&&x.mipmaps.length>0){O.__webglFramebuffer=[];for(let me=0;me<x.mipmaps.length;me++)O.__webglFramebuffer[me]=i.createFramebuffer()}else O.__webglFramebuffer=i.createFramebuffer();if(Ae)for(let me=0,xe=se.length;me<xe;me++){const et=n.get(se[me]);et.__webglTexture===void 0&&(et.__webglTexture=i.createTexture(),a.memory.textures++)}if(w.samples>0&&Ce(w)===!1){O.__webglMultisampledFramebuffer=i.createFramebuffer(),O.__webglColorRenderbuffer=[],t.bindFramebuffer(i.FRAMEBUFFER,O.__webglMultisampledFramebuffer);for(let me=0;me<se.length;me++){const xe=se[me];O.__webglColorRenderbuffer[me]=i.createRenderbuffer(),i.bindRenderbuffer(i.RENDERBUFFER,O.__webglColorRenderbuffer[me]);const et=r.convert(xe.format,xe.colorSpace),oe=r.convert(xe.type),ye=T(xe.internalFormat,et,oe,xe.colorSpace,w.isXRRenderTarget===!0),De=Te(w);i.renderbufferStorageMultisample(i.RENDERBUFFER,De,ye,w.width,w.height),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+me,i.RENDERBUFFER,O.__webglColorRenderbuffer[me])}i.bindRenderbuffer(i.RENDERBUFFER,null),w.depthBuffer&&(O.__webglDepthRenderbuffer=i.createRenderbuffer(),de(O.__webglDepthRenderbuffer,w,!0)),t.bindFramebuffer(i.FRAMEBUFFER,null)}}if(Q){t.bindTexture(i.TEXTURE_CUBE_MAP,ee.__webglTexture),q(i.TEXTURE_CUBE_MAP,x);for(let me=0;me<6;me++)if(x.mipmaps&&x.mipmaps.length>0)for(let xe=0;xe<x.mipmaps.length;xe++)ce(O.__webglFramebuffer[me][xe],w,x,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+me,xe);else ce(O.__webglFramebuffer[me],w,x,i.COLOR_ATTACHMENT0,i.TEXTURE_CUBE_MAP_POSITIVE_X+me,0);m(x)&&u(i.TEXTURE_CUBE_MAP),t.unbindTexture()}else if(Ae){for(let me=0,xe=se.length;me<xe;me++){const et=se[me],oe=n.get(et);t.bindTexture(i.TEXTURE_2D,oe.__webglTexture),q(i.TEXTURE_2D,et),ce(O.__webglFramebuffer,w,et,i.COLOR_ATTACHMENT0+me,i.TEXTURE_2D,0),m(et)&&u(i.TEXTURE_2D)}t.unbindTexture()}else{let me=i.TEXTURE_2D;if((w.isWebGL3DRenderTarget||w.isWebGLArrayRenderTarget)&&(me=w.isWebGL3DRenderTarget?i.TEXTURE_3D:i.TEXTURE_2D_ARRAY),t.bindTexture(me,ee.__webglTexture),q(me,x),x.mipmaps&&x.mipmaps.length>0)for(let xe=0;xe<x.mipmaps.length;xe++)ce(O.__webglFramebuffer[xe],w,x,i.COLOR_ATTACHMENT0,me,xe);else ce(O.__webglFramebuffer,w,x,i.COLOR_ATTACHMENT0,me,0);m(x)&&u(me),t.unbindTexture()}w.depthBuffer&&Ne(w)}function Ye(w){const x=w.textures;for(let O=0,ee=x.length;O<ee;O++){const se=x[O];if(m(se)){const Q=b(w),Ae=n.get(se).__webglTexture;t.bindTexture(Q,Ae),u(Q),t.unbindTexture()}}}const bt=[],L=[];function Ue(w){if(w.samples>0){if(Ce(w)===!1){const x=w.textures,O=w.width,ee=w.height;let se=i.COLOR_BUFFER_BIT;const Q=w.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT,Ae=n.get(w),me=x.length>1;if(me)for(let xe=0;xe<x.length;xe++)t.bindFramebuffer(i.FRAMEBUFFER,Ae.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+xe,i.RENDERBUFFER,null),t.bindFramebuffer(i.FRAMEBUFFER,Ae.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+xe,i.TEXTURE_2D,null,0);t.bindFramebuffer(i.READ_FRAMEBUFFER,Ae.__webglMultisampledFramebuffer),t.bindFramebuffer(i.DRAW_FRAMEBUFFER,Ae.__webglFramebuffer);for(let xe=0;xe<x.length;xe++){if(w.resolveDepthBuffer&&(w.depthBuffer&&(se|=i.DEPTH_BUFFER_BIT),w.stencilBuffer&&w.resolveStencilBuffer&&(se|=i.STENCIL_BUFFER_BIT)),me){i.framebufferRenderbuffer(i.READ_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.RENDERBUFFER,Ae.__webglColorRenderbuffer[xe]);const et=n.get(x[xe]).__webglTexture;i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0,i.TEXTURE_2D,et,0)}i.blitFramebuffer(0,0,O,ee,0,0,O,ee,se,i.NEAREST),l===!0&&(bt.length=0,L.length=0,bt.push(i.COLOR_ATTACHMENT0+xe),w.depthBuffer&&w.resolveDepthBuffer===!1&&(bt.push(Q),L.push(Q),i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,L)),i.invalidateFramebuffer(i.READ_FRAMEBUFFER,bt))}if(t.bindFramebuffer(i.READ_FRAMEBUFFER,null),t.bindFramebuffer(i.DRAW_FRAMEBUFFER,null),me)for(let xe=0;xe<x.length;xe++){t.bindFramebuffer(i.FRAMEBUFFER,Ae.__webglMultisampledFramebuffer),i.framebufferRenderbuffer(i.FRAMEBUFFER,i.COLOR_ATTACHMENT0+xe,i.RENDERBUFFER,Ae.__webglColorRenderbuffer[xe]);const et=n.get(x[xe]).__webglTexture;t.bindFramebuffer(i.FRAMEBUFFER,Ae.__webglFramebuffer),i.framebufferTexture2D(i.DRAW_FRAMEBUFFER,i.COLOR_ATTACHMENT0+xe,i.TEXTURE_2D,et,0)}t.bindFramebuffer(i.DRAW_FRAMEBUFFER,Ae.__webglMultisampledFramebuffer)}else if(w.depthBuffer&&w.resolveDepthBuffer===!1&&l){const x=w.stencilBuffer?i.DEPTH_STENCIL_ATTACHMENT:i.DEPTH_ATTACHMENT;i.invalidateFramebuffer(i.DRAW_FRAMEBUFFER,[x])}}}function Te(w){return Math.min(s.maxSamples,w.samples)}function Ce(w){const x=n.get(w);return w.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&x.__useRenderToTexture!==!1}function Ee(w){const x=a.render.frame;h.get(w)!==x&&(h.set(w,x),w.update())}function nt(w,x){const O=w.colorSpace,ee=w.format,se=w.type;return w.isCompressedTexture===!0||w.isVideoTexture===!0||O!==cs&&O!==ei&&(at.getTransfer(O)===pt?(ee!==yn||se!==Hn)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",O)),x}function we(w){return typeof HTMLImageElement<"u"&&w instanceof HTMLImageElement?(c.width=w.naturalWidth||w.width,c.height=w.naturalHeight||w.height):typeof VideoFrame<"u"&&w instanceof VideoFrame?(c.width=w.displayWidth,c.height=w.displayHeight):(c.width=w.width,c.height=w.height),c}this.allocateTextureUnit=z,this.resetTextureUnits=V,this.setTexture2D=X,this.setTexture2DArray=j,this.setTexture3D=ie,this.setTextureCube=$,this.rebindTextures=Xe,this.setupRenderTarget=gt,this.updateRenderTargetMipmap=Ye,this.updateMultisampleRenderTarget=Ue,this.setupDepthRenderbuffer=Ne,this.setupFrameBufferTexture=ce,this.useMultisampledRTT=Ce}function X0(i,e){function t(n,s=ei){let r;const a=at.getTransfer(s);if(n===Hn)return i.UNSIGNED_BYTE;if(n===zo)return i.UNSIGNED_SHORT_4_4_4_4;if(n===Go)return i.UNSIGNED_SHORT_5_5_5_1;if(n===Nc)return i.UNSIGNED_INT_5_9_9_9_REV;if(n===Dc)return i.BYTE;if(n===Uc)return i.SHORT;if(n===Bs)return i.UNSIGNED_SHORT;if(n===ko)return i.INT;if(n===Si)return i.UNSIGNED_INT;if(n===Bn)return i.FLOAT;if(n===ks)return i.HALF_FLOAT;if(n===Fc)return i.ALPHA;if(n===Bc)return i.RGB;if(n===yn)return i.RGBA;if(n===Oc)return i.LUMINANCE;if(n===kc)return i.LUMINANCE_ALPHA;if(n===ns)return i.DEPTH_COMPONENT;if(n===ls)return i.DEPTH_STENCIL;if(n===zc)return i.RED;if(n===Ho)return i.RED_INTEGER;if(n===Gc)return i.RG;if(n===Vo)return i.RG_INTEGER;if(n===Wo)return i.RGBA_INTEGER;if(n===Ar||n===Rr||n===Cr||n===Pr)if(a===pt)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(n===Ar)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===Rr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===Cr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===Pr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(n===Ar)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===Rr)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===Cr)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===Pr)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===no||n===io||n===so||n===ro)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(n===no)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===io)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===so)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===ro)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===ao||n===oo||n===lo)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(n===ao||n===oo)return a===pt?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(n===lo)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(n===co||n===ho||n===uo||n===fo||n===po||n===mo||n===go||n===_o||n===vo||n===xo||n===yo||n===Mo||n===So||n===Eo)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(n===co)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===ho)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===uo)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===fo)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===po)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===mo)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===go)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===_o)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===vo)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===xo)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===yo)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===Mo)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===So)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===Eo)return a===pt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===Lr||n===bo||n===To)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(n===Lr)return a===pt?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===bo)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===To)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===Hc||n===wo||n===Ao||n===Ro)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(n===Lr)return r.COMPRESSED_RED_RGTC1_EXT;if(n===wo)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===Ao)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===Ro)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===os?i.UNSIGNED_INT_24_8:i[n]!==void 0?i[n]:null}return{convert:t}}const q0={type:"move"};class Ua{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new zt,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new zt,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new A,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new A),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new zt,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new A,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new A),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){const t=this._hand;if(t)for(const n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let s=null,r=null,a=null;const o=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){a=!0;for(const _ of e.hand.values()){const m=t.getJointPose(_,n),u=this._getHandJoint(c,_);m!==null&&(u.matrix.fromArray(m.transform.matrix),u.matrix.decompose(u.position,u.rotation,u.scale),u.matrixWorldNeedsUpdate=!0,u.jointRadius=m.radius),u.visible=m!==null}const h=c.joints["index-finger-tip"],d=c.joints["thumb-tip"],f=h.position.distanceTo(d.position),p=.02,g=.005;c.inputState.pinching&&f>p+g?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&f<=p-g&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=t.getPose(e.gripSpace,n),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1));o!==null&&(s=t.getPose(e.targetRaySpace,n),s===null&&r!==null&&(s=r),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.rotation,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(q0)))}return o!==null&&(o.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){const n=new zt;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}}const $0=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,Y0=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`;class K0{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t,n){if(this.texture===null){const s=new Kt,r=e.properties.get(s);r.__webglTexture=t.texture,(t.depthNear!==n.depthNear||t.depthFar!==n.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=s}}getMesh(e){if(this.texture!==null&&this.mesh===null){const t=e.cameras[0].viewport,n=new ai({vertexShader:$0,fragmentShader:Y0,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new ue(new jt(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}}class Z0 extends us{constructor(e,t){super();const n=this;let s=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,d=null,f=null,p=null,g=null;const _=new K0,m=t.getContextAttributes();let u=null,b=null;const T=[],y=[],I=new Oe;let R=null;const P=new nn;P.viewport=new mt;const C=new nn;C.viewport=new mt;const M=[P,C],v=new mu;let D=null,V=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(G){let ne=T[G];return ne===void 0&&(ne=new Ua,T[G]=ne),ne.getTargetRaySpace()},this.getControllerGrip=function(G){let ne=T[G];return ne===void 0&&(ne=new Ua,T[G]=ne),ne.getGripSpace()},this.getHand=function(G){let ne=T[G];return ne===void 0&&(ne=new Ua,T[G]=ne),ne.getHandSpace()};function z(G){const ne=y.indexOf(G.inputSource);if(ne===-1)return;const ce=T[ne];ce!==void 0&&(ce.update(G.inputSource,G.frame,c||a),ce.dispatchEvent({type:G.type,data:G.inputSource}))}function J(){s.removeEventListener("select",z),s.removeEventListener("selectstart",z),s.removeEventListener("selectend",z),s.removeEventListener("squeeze",z),s.removeEventListener("squeezestart",z),s.removeEventListener("squeezeend",z),s.removeEventListener("end",J),s.removeEventListener("inputsourceschange",X);for(let G=0;G<T.length;G++){const ne=y[G];ne!==null&&(y[G]=null,T[G].disconnect(ne))}D=null,V=null,_.reset(),e.setRenderTarget(u),p=null,f=null,d=null,s=null,b=null,be.stop(),n.isPresenting=!1,e.setPixelRatio(R),e.setSize(I.width,I.height,!1),n.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(G){r=G,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(G){o=G,n.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(G){c=G},this.getBaseLayer=function(){return f!==null?f:p},this.getBinding=function(){return d},this.getFrame=function(){return g},this.getSession=function(){return s},this.setSession=async function(G){if(s=G,s!==null){if(u=e.getRenderTarget(),s.addEventListener("select",z),s.addEventListener("selectstart",z),s.addEventListener("selectend",z),s.addEventListener("squeeze",z),s.addEventListener("squeezestart",z),s.addEventListener("squeezeend",z),s.addEventListener("end",J),s.addEventListener("inputsourceschange",X),m.xrCompatible!==!0&&await t.makeXRCompatible(),R=e.getPixelRatio(),e.getSize(I),s.enabledFeatures!==void 0&&s.enabledFeatures.includes("layers")){let ce=null,de=null,Le=null;m.depth&&(Le=m.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,ce=m.stencil?ls:ns,de=m.stencil?os:Si);const Ne={colorFormat:t.RGBA8,depthFormat:Le,scaleFactor:r};d=new XRWebGLBinding(s,t),f=d.createProjectionLayer(Ne),s.updateRenderState({layers:[f]}),e.setPixelRatio(1),e.setSize(f.textureWidth,f.textureHeight,!1),b=new Ei(f.textureWidth,f.textureHeight,{format:yn,type:Hn,depthTexture:new ih(f.textureWidth,f.textureHeight,de,void 0,void 0,void 0,void 0,void 0,void 0,ce),stencilBuffer:m.stencil,colorSpace:e.outputColorSpace,samples:m.antialias?4:0,resolveDepthBuffer:f.ignoreDepthValues===!1})}else{const ce={antialias:m.antialias,alpha:!0,depth:m.depth,stencil:m.stencil,framebufferScaleFactor:r};p=new XRWebGLLayer(s,t,ce),s.updateRenderState({baseLayer:p}),e.setPixelRatio(1),e.setSize(p.framebufferWidth,p.framebufferHeight,!1),b=new Ei(p.framebufferWidth,p.framebufferHeight,{format:yn,type:Hn,colorSpace:e.outputColorSpace,stencilBuffer:m.stencil})}b.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await s.requestReferenceSpace(o),be.setContext(s),be.start(),n.isPresenting=!0,n.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return _.getDepthTexture()};function X(G){for(let ne=0;ne<G.removed.length;ne++){const ce=G.removed[ne],de=y.indexOf(ce);de>=0&&(y[de]=null,T[de].disconnect(ce))}for(let ne=0;ne<G.added.length;ne++){const ce=G.added[ne];let de=y.indexOf(ce);if(de===-1){for(let Ne=0;Ne<T.length;Ne++)if(Ne>=y.length){y.push(ce),de=Ne;break}else if(y[Ne]===null){y[Ne]=ce,de=Ne;break}if(de===-1)break}const Le=T[de];Le&&Le.connect(ce)}}const j=new A,ie=new A;function $(G,ne,ce){j.setFromMatrixPosition(ne.matrixWorld),ie.setFromMatrixPosition(ce.matrixWorld);const de=j.distanceTo(ie),Le=ne.projectionMatrix.elements,Ne=ce.projectionMatrix.elements,Xe=Le[14]/(Le[10]-1),gt=Le[14]/(Le[10]+1),Ye=(Le[9]+1)/Le[5],bt=(Le[9]-1)/Le[5],L=(Le[8]-1)/Le[0],Ue=(Ne[8]+1)/Ne[0],Te=Xe*L,Ce=Xe*Ue,Ee=de/(-L+Ue),nt=Ee*-L;if(ne.matrixWorld.decompose(G.position,G.quaternion,G.scale),G.translateX(nt),G.translateZ(Ee),G.matrixWorld.compose(G.position,G.quaternion,G.scale),G.matrixWorldInverse.copy(G.matrixWorld).invert(),Le[10]===-1)G.projectionMatrix.copy(ne.projectionMatrix),G.projectionMatrixInverse.copy(ne.projectionMatrixInverse);else{const we=Xe+Ee,w=gt+Ee,x=Te-nt,O=Ce+(de-nt),ee=Ye*gt/w*we,se=bt*gt/w*we;G.projectionMatrix.makePerspective(x,O,ee,se,we,w),G.projectionMatrixInverse.copy(G.projectionMatrix).invert()}}function le(G,ne){ne===null?G.matrixWorld.copy(G.matrix):G.matrixWorld.multiplyMatrices(ne.matrixWorld,G.matrix),G.matrixWorldInverse.copy(G.matrixWorld).invert()}this.updateCamera=function(G){if(s===null)return;let ne=G.near,ce=G.far;_.texture!==null&&(_.depthNear>0&&(ne=_.depthNear),_.depthFar>0&&(ce=_.depthFar)),v.near=C.near=P.near=ne,v.far=C.far=P.far=ce,(D!==v.near||V!==v.far)&&(s.updateRenderState({depthNear:v.near,depthFar:v.far}),D=v.near,V=v.far),P.layers.mask=G.layers.mask|2,C.layers.mask=G.layers.mask|4,v.layers.mask=P.layers.mask|C.layers.mask;const de=G.parent,Le=v.cameras;le(v,de);for(let Ne=0;Ne<Le.length;Ne++)le(Le[Ne],de);Le.length===2?$(v,P,C):v.projectionMatrix.copy(P.projectionMatrix),U(G,v,de)};function U(G,ne,ce){ce===null?G.matrix.copy(ne.matrixWorld):(G.matrix.copy(ce.matrixWorld),G.matrix.invert(),G.matrix.multiply(ne.matrixWorld)),G.matrix.decompose(G.position,G.quaternion,G.scale),G.updateMatrixWorld(!0),G.projectionMatrix.copy(ne.projectionMatrix),G.projectionMatrixInverse.copy(ne.projectionMatrixInverse),G.isPerspectiveCamera&&(G.fov=Os*2*Math.atan(1/G.projectionMatrix.elements[5]),G.zoom=1)}this.getCamera=function(){return v},this.getFoveation=function(){if(!(f===null&&p===null))return l},this.setFoveation=function(G){l=G,f!==null&&(f.fixedFoveation=G),p!==null&&p.fixedFoveation!==void 0&&(p.fixedFoveation=G)},this.hasDepthSensing=function(){return _.texture!==null},this.getDepthSensingMesh=function(){return _.getMesh(v)};let Y=null;function q(G,ne){if(h=ne.getViewerPose(c||a),g=ne,h!==null){const ce=h.views;p!==null&&(e.setRenderTargetFramebuffer(b,p.framebuffer),e.setRenderTarget(b));let de=!1;ce.length!==v.cameras.length&&(v.cameras.length=0,de=!0);for(let Ne=0;Ne<ce.length;Ne++){const Xe=ce[Ne];let gt=null;if(p!==null)gt=p.getViewport(Xe);else{const bt=d.getViewSubImage(f,Xe);gt=bt.viewport,Ne===0&&(e.setRenderTargetTextures(b,bt.colorTexture,f.ignoreDepthValues?void 0:bt.depthStencilTexture),e.setRenderTarget(b))}let Ye=M[Ne];Ye===void 0&&(Ye=new nn,Ye.layers.enable(Ne),Ye.viewport=new mt,M[Ne]=Ye),Ye.matrix.fromArray(Xe.transform.matrix),Ye.matrix.decompose(Ye.position,Ye.quaternion,Ye.scale),Ye.projectionMatrix.fromArray(Xe.projectionMatrix),Ye.projectionMatrixInverse.copy(Ye.projectionMatrix).invert(),Ye.viewport.set(gt.x,gt.y,gt.width,gt.height),Ne===0&&(v.matrix.copy(Ye.matrix),v.matrix.decompose(v.position,v.quaternion,v.scale)),de===!0&&v.cameras.push(Ye)}const Le=s.enabledFeatures;if(Le&&Le.includes("depth-sensing")){const Ne=d.getDepthInformation(ce[0]);Ne&&Ne.isValid&&Ne.texture&&_.init(e,Ne,s.renderState)}}for(let ce=0;ce<T.length;ce++){const de=y[ce],Le=T[ce];de!==null&&Le!==void 0&&Le.update(de,ne,c||a)}Y&&Y(G,ne),ne.detectedPlanes&&n.dispatchEvent({type:"planesdetected",data:ne}),g=null}const be=new oh;be.setAnimationLoop(q),this.setAnimationLoop=function(G){Y=G},this.dispose=function(){}}}const pi=new Sn,j0=new vt;function J0(i,e){function t(m,u){m.matrixAutoUpdate===!0&&m.updateMatrix(),u.value.copy(m.matrix)}function n(m,u){u.color.getRGB(m.fogColor.value,Zc(i)),u.isFog?(m.fogNear.value=u.near,m.fogFar.value=u.far):u.isFogExp2&&(m.fogDensity.value=u.density)}function s(m,u,b,T,y){u.isMeshBasicMaterial||u.isMeshLambertMaterial?r(m,u):u.isMeshToonMaterial?(r(m,u),d(m,u)):u.isMeshPhongMaterial?(r(m,u),h(m,u)):u.isMeshStandardMaterial?(r(m,u),f(m,u),u.isMeshPhysicalMaterial&&p(m,u,y)):u.isMeshMatcapMaterial?(r(m,u),g(m,u)):u.isMeshDepthMaterial?r(m,u):u.isMeshDistanceMaterial?(r(m,u),_(m,u)):u.isMeshNormalMaterial?r(m,u):u.isLineBasicMaterial?(a(m,u),u.isLineDashedMaterial&&o(m,u)):u.isPointsMaterial?l(m,u,b,T):u.isSpriteMaterial?c(m,u):u.isShadowMaterial?(m.color.value.copy(u.color),m.opacity.value=u.opacity):u.isShaderMaterial&&(u.uniformsNeedUpdate=!1)}function r(m,u){m.opacity.value=u.opacity,u.color&&m.diffuse.value.copy(u.color),u.emissive&&m.emissive.value.copy(u.emissive).multiplyScalar(u.emissiveIntensity),u.map&&(m.map.value=u.map,t(u.map,m.mapTransform)),u.alphaMap&&(m.alphaMap.value=u.alphaMap,t(u.alphaMap,m.alphaMapTransform)),u.bumpMap&&(m.bumpMap.value=u.bumpMap,t(u.bumpMap,m.bumpMapTransform),m.bumpScale.value=u.bumpScale,u.side===Yt&&(m.bumpScale.value*=-1)),u.normalMap&&(m.normalMap.value=u.normalMap,t(u.normalMap,m.normalMapTransform),m.normalScale.value.copy(u.normalScale),u.side===Yt&&m.normalScale.value.negate()),u.displacementMap&&(m.displacementMap.value=u.displacementMap,t(u.displacementMap,m.displacementMapTransform),m.displacementScale.value=u.displacementScale,m.displacementBias.value=u.displacementBias),u.emissiveMap&&(m.emissiveMap.value=u.emissiveMap,t(u.emissiveMap,m.emissiveMapTransform)),u.specularMap&&(m.specularMap.value=u.specularMap,t(u.specularMap,m.specularMapTransform)),u.alphaTest>0&&(m.alphaTest.value=u.alphaTest);const b=e.get(u),T=b.envMap,y=b.envMapRotation;T&&(m.envMap.value=T,pi.copy(y),pi.x*=-1,pi.y*=-1,pi.z*=-1,T.isCubeTexture&&T.isRenderTargetTexture===!1&&(pi.y*=-1,pi.z*=-1),m.envMapRotation.value.setFromMatrix4(j0.makeRotationFromEuler(pi)),m.flipEnvMap.value=T.isCubeTexture&&T.isRenderTargetTexture===!1?-1:1,m.reflectivity.value=u.reflectivity,m.ior.value=u.ior,m.refractionRatio.value=u.refractionRatio),u.lightMap&&(m.lightMap.value=u.lightMap,m.lightMapIntensity.value=u.lightMapIntensity,t(u.lightMap,m.lightMapTransform)),u.aoMap&&(m.aoMap.value=u.aoMap,m.aoMapIntensity.value=u.aoMapIntensity,t(u.aoMap,m.aoMapTransform))}function a(m,u){m.diffuse.value.copy(u.color),m.opacity.value=u.opacity,u.map&&(m.map.value=u.map,t(u.map,m.mapTransform))}function o(m,u){m.dashSize.value=u.dashSize,m.totalSize.value=u.dashSize+u.gapSize,m.scale.value=u.scale}function l(m,u,b,T){m.diffuse.value.copy(u.color),m.opacity.value=u.opacity,m.size.value=u.size*b,m.scale.value=T*.5,u.map&&(m.map.value=u.map,t(u.map,m.uvTransform)),u.alphaMap&&(m.alphaMap.value=u.alphaMap,t(u.alphaMap,m.alphaMapTransform)),u.alphaTest>0&&(m.alphaTest.value=u.alphaTest)}function c(m,u){m.diffuse.value.copy(u.color),m.opacity.value=u.opacity,m.rotation.value=u.rotation,u.map&&(m.map.value=u.map,t(u.map,m.mapTransform)),u.alphaMap&&(m.alphaMap.value=u.alphaMap,t(u.alphaMap,m.alphaMapTransform)),u.alphaTest>0&&(m.alphaTest.value=u.alphaTest)}function h(m,u){m.specular.value.copy(u.specular),m.shininess.value=Math.max(u.shininess,1e-4)}function d(m,u){u.gradientMap&&(m.gradientMap.value=u.gradientMap)}function f(m,u){m.metalness.value=u.metalness,u.metalnessMap&&(m.metalnessMap.value=u.metalnessMap,t(u.metalnessMap,m.metalnessMapTransform)),m.roughness.value=u.roughness,u.roughnessMap&&(m.roughnessMap.value=u.roughnessMap,t(u.roughnessMap,m.roughnessMapTransform)),u.envMap&&(m.envMapIntensity.value=u.envMapIntensity)}function p(m,u,b){m.ior.value=u.ior,u.sheen>0&&(m.sheenColor.value.copy(u.sheenColor).multiplyScalar(u.sheen),m.sheenRoughness.value=u.sheenRoughness,u.sheenColorMap&&(m.sheenColorMap.value=u.sheenColorMap,t(u.sheenColorMap,m.sheenColorMapTransform)),u.sheenRoughnessMap&&(m.sheenRoughnessMap.value=u.sheenRoughnessMap,t(u.sheenRoughnessMap,m.sheenRoughnessMapTransform))),u.clearcoat>0&&(m.clearcoat.value=u.clearcoat,m.clearcoatRoughness.value=u.clearcoatRoughness,u.clearcoatMap&&(m.clearcoatMap.value=u.clearcoatMap,t(u.clearcoatMap,m.clearcoatMapTransform)),u.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=u.clearcoatRoughnessMap,t(u.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),u.clearcoatNormalMap&&(m.clearcoatNormalMap.value=u.clearcoatNormalMap,t(u.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(u.clearcoatNormalScale),u.side===Yt&&m.clearcoatNormalScale.value.negate())),u.dispersion>0&&(m.dispersion.value=u.dispersion),u.iridescence>0&&(m.iridescence.value=u.iridescence,m.iridescenceIOR.value=u.iridescenceIOR,m.iridescenceThicknessMinimum.value=u.iridescenceThicknessRange[0],m.iridescenceThicknessMaximum.value=u.iridescenceThicknessRange[1],u.iridescenceMap&&(m.iridescenceMap.value=u.iridescenceMap,t(u.iridescenceMap,m.iridescenceMapTransform)),u.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=u.iridescenceThicknessMap,t(u.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),u.transmission>0&&(m.transmission.value=u.transmission,m.transmissionSamplerMap.value=b.texture,m.transmissionSamplerSize.value.set(b.width,b.height),u.transmissionMap&&(m.transmissionMap.value=u.transmissionMap,t(u.transmissionMap,m.transmissionMapTransform)),m.thickness.value=u.thickness,u.thicknessMap&&(m.thicknessMap.value=u.thicknessMap,t(u.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=u.attenuationDistance,m.attenuationColor.value.copy(u.attenuationColor)),u.anisotropy>0&&(m.anisotropyVector.value.set(u.anisotropy*Math.cos(u.anisotropyRotation),u.anisotropy*Math.sin(u.anisotropyRotation)),u.anisotropyMap&&(m.anisotropyMap.value=u.anisotropyMap,t(u.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=u.specularIntensity,m.specularColor.value.copy(u.specularColor),u.specularColorMap&&(m.specularColorMap.value=u.specularColorMap,t(u.specularColorMap,m.specularColorMapTransform)),u.specularIntensityMap&&(m.specularIntensityMap.value=u.specularIntensityMap,t(u.specularIntensityMap,m.specularIntensityMapTransform))}function g(m,u){u.matcap&&(m.matcap.value=u.matcap)}function _(m,u){const b=e.get(u).light;m.referencePosition.value.setFromMatrixPosition(b.matrixWorld),m.nearDistance.value=b.shadow.camera.near,m.farDistance.value=b.shadow.camera.far}return{refreshFogUniforms:n,refreshMaterialUniforms:s}}function Q0(i,e,t,n){let s={},r={},a=[];const o=i.getParameter(i.MAX_UNIFORM_BUFFER_BINDINGS);function l(b,T){const y=T.program;n.uniformBlockBinding(b,y)}function c(b,T){let y=s[b.id];y===void 0&&(g(b),y=h(b),s[b.id]=y,b.addEventListener("dispose",m));const I=T.program;n.updateUBOMapping(b,I);const R=e.render.frame;r[b.id]!==R&&(f(b),r[b.id]=R)}function h(b){const T=d();b.__bindingPointIndex=T;const y=i.createBuffer(),I=b.__size,R=b.usage;return i.bindBuffer(i.UNIFORM_BUFFER,y),i.bufferData(i.UNIFORM_BUFFER,I,R),i.bindBuffer(i.UNIFORM_BUFFER,null),i.bindBufferBase(i.UNIFORM_BUFFER,T,y),y}function d(){for(let b=0;b<o;b++)if(a.indexOf(b)===-1)return a.push(b),b;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function f(b){const T=s[b.id],y=b.uniforms,I=b.__cache;i.bindBuffer(i.UNIFORM_BUFFER,T);for(let R=0,P=y.length;R<P;R++){const C=Array.isArray(y[R])?y[R]:[y[R]];for(let M=0,v=C.length;M<v;M++){const D=C[M];if(p(D,R,M,I)===!0){const V=D.__offset,z=Array.isArray(D.value)?D.value:[D.value];let J=0;for(let X=0;X<z.length;X++){const j=z[X],ie=_(j);typeof j=="number"||typeof j=="boolean"?(D.__data[0]=j,i.bufferSubData(i.UNIFORM_BUFFER,V+J,D.__data)):j.isMatrix3?(D.__data[0]=j.elements[0],D.__data[1]=j.elements[1],D.__data[2]=j.elements[2],D.__data[3]=0,D.__data[4]=j.elements[3],D.__data[5]=j.elements[4],D.__data[6]=j.elements[5],D.__data[7]=0,D.__data[8]=j.elements[6],D.__data[9]=j.elements[7],D.__data[10]=j.elements[8],D.__data[11]=0):(j.toArray(D.__data,J),J+=ie.storage/Float32Array.BYTES_PER_ELEMENT)}i.bufferSubData(i.UNIFORM_BUFFER,V,D.__data)}}}i.bindBuffer(i.UNIFORM_BUFFER,null)}function p(b,T,y,I){const R=b.value,P=T+"_"+y;if(I[P]===void 0)return typeof R=="number"||typeof R=="boolean"?I[P]=R:I[P]=R.clone(),!0;{const C=I[P];if(typeof R=="number"||typeof R=="boolean"){if(C!==R)return I[P]=R,!0}else if(C.equals(R)===!1)return C.copy(R),!0}return!1}function g(b){const T=b.uniforms;let y=0;const I=16;for(let P=0,C=T.length;P<C;P++){const M=Array.isArray(T[P])?T[P]:[T[P]];for(let v=0,D=M.length;v<D;v++){const V=M[v],z=Array.isArray(V.value)?V.value:[V.value];for(let J=0,X=z.length;J<X;J++){const j=z[J],ie=_(j),$=y%I,le=$%ie.boundary,U=$+le;y+=le,U!==0&&I-U<ie.storage&&(y+=I-U),V.__data=new Float32Array(ie.storage/Float32Array.BYTES_PER_ELEMENT),V.__offset=y,y+=ie.storage}}}const R=y%I;return R>0&&(y+=I-R),b.__size=y,b.__cache={},this}function _(b){const T={boundary:0,storage:0};return typeof b=="number"||typeof b=="boolean"?(T.boundary=4,T.storage=4):b.isVector2?(T.boundary=8,T.storage=8):b.isVector3||b.isColor?(T.boundary=16,T.storage=12):b.isVector4?(T.boundary=16,T.storage=16):b.isMatrix3?(T.boundary=48,T.storage=48):b.isMatrix4?(T.boundary=64,T.storage=64):b.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",b),T}function m(b){const T=b.target;T.removeEventListener("dispose",m);const y=a.indexOf(T.__bindingPointIndex);a.splice(y,1),i.deleteBuffer(s[T.id]),delete s[T.id],delete r[T.id]}function u(){for(const b in s)i.deleteBuffer(s[b]);a=[],s={},r={}}return{bind:l,update:c,dispose:u}}class eg{constructor(e={}){const{canvas:t=Id(),context:n=null,depth:s=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:d=!1,reverseDepthBuffer:f=!1}=e;this.isWebGLRenderer=!0;let p;if(n!==null){if(typeof WebGLRenderingContext<"u"&&n instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=n.getContextAttributes().alpha}else p=a;const g=new Uint32Array(4),_=new Int32Array(4);let m=null,u=null;const b=[],T=[];this.domElement=t,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this._outputColorSpace=Ut,this.toneMapping=ii,this.toneMappingExposure=1;const y=this;let I=!1,R=0,P=0,C=null,M=-1,v=null;const D=new mt,V=new mt;let z=null;const J=new He(0);let X=0,j=t.width,ie=t.height,$=1,le=null,U=null;const Y=new mt(0,0,j,ie),q=new mt(0,0,j,ie);let be=!1;const G=new Ko;let ne=!1,ce=!1;this.transmissionResolutionScale=1;const de=new vt,Le=new vt,Ne=new A,Xe=new mt,gt={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0};let Ye=!1;function bt(){return C===null?$:1}let L=n;function Ue(S,F){return t.getContext(S,F)}try{const S={alpha:!0,depth:s,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:d};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${Oo}`),t.addEventListener("webglcontextlost",te,!1),t.addEventListener("webglcontextrestored",_e,!1),t.addEventListener("webglcontextcreationerror",ge,!1),L===null){const F="webgl2";if(L=Ue(F,S),L===null)throw Ue(F)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(S){throw console.error("THREE.WebGLRenderer: "+S.message),S}let Te,Ce,Ee,nt,we,w,x,O,ee,se,Q,Ae,me,xe,et,oe,ye,De,Fe,Me,je,Ve,xt,N;function fe(){Te=new cm(L),Te.init(),Ve=new X0(L,Te),Ce=new im(L,Te,e,Ve),Ee=new V0(L,Te),Ce.reverseDepthBuffer&&f&&Ee.buffers.depth.setReversed(!0),nt=new um(L),we=new P0,w=new W0(L,Te,Ee,we,Ce,Ve,nt),x=new rm(y),O=new lm(y),ee=new vu(L),xt=new tm(L,ee),se=new hm(L,ee,nt,xt),Q=new pm(L,se,ee,nt),Fe=new fm(L,Ce,w),oe=new sm(we),Ae=new C0(y,x,O,Te,Ce,xt,oe),me=new J0(y,we),xe=new I0,et=new O0(Te),De=new em(y,x,O,Ee,Q,p,l),ye=new G0(y,Q,Ce),N=new Q0(L,nt,Ce,Ee),Me=new nm(L,Te,nt),je=new dm(L,Te,nt),nt.programs=Ae.programs,y.capabilities=Ce,y.extensions=Te,y.properties=we,y.renderLists=xe,y.shadowMap=ye,y.state=Ee,y.info=nt}fe();const Z=new Z0(y,L);this.xr=Z,this.getContext=function(){return L},this.getContextAttributes=function(){return L.getContextAttributes()},this.forceContextLoss=function(){const S=Te.get("WEBGL_lose_context");S&&S.loseContext()},this.forceContextRestore=function(){const S=Te.get("WEBGL_lose_context");S&&S.restoreContext()},this.getPixelRatio=function(){return $},this.setPixelRatio=function(S){S!==void 0&&($=S,this.setSize(j,ie,!1))},this.getSize=function(S){return S.set(j,ie)},this.setSize=function(S,F,H=!0){if(Z.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}j=S,ie=F,t.width=Math.floor(S*$),t.height=Math.floor(F*$),H===!0&&(t.style.width=S+"px",t.style.height=F+"px"),this.setViewport(0,0,S,F)},this.getDrawingBufferSize=function(S){return S.set(j*$,ie*$).floor()},this.setDrawingBufferSize=function(S,F,H){j=S,ie=F,$=H,t.width=Math.floor(S*H),t.height=Math.floor(F*H),this.setViewport(0,0,S,F)},this.getCurrentViewport=function(S){return S.copy(D)},this.getViewport=function(S){return S.copy(Y)},this.setViewport=function(S,F,H,W){S.isVector4?Y.set(S.x,S.y,S.z,S.w):Y.set(S,F,H,W),Ee.viewport(D.copy(Y).multiplyScalar($).round())},this.getScissor=function(S){return S.copy(q)},this.setScissor=function(S,F,H,W){S.isVector4?q.set(S.x,S.y,S.z,S.w):q.set(S,F,H,W),Ee.scissor(V.copy(q).multiplyScalar($).round())},this.getScissorTest=function(){return be},this.setScissorTest=function(S){Ee.setScissorTest(be=S)},this.setOpaqueSort=function(S){le=S},this.setTransparentSort=function(S){U=S},this.getClearColor=function(S){return S.copy(De.getClearColor())},this.setClearColor=function(){De.setClearColor.apply(De,arguments)},this.getClearAlpha=function(){return De.getClearAlpha()},this.setClearAlpha=function(){De.setClearAlpha.apply(De,arguments)},this.clear=function(S=!0,F=!0,H=!0){let W=0;if(S){let B=!1;if(C!==null){const re=C.texture.format;B=re===Wo||re===Vo||re===Ho}if(B){const re=C.texture.type,pe=re===Hn||re===Si||re===Bs||re===os||re===zo||re===Go,ve=De.getClearColor(),Se=De.getClearAlpha(),Be=ve.r,ke=ve.g,Pe=ve.b;pe?(g[0]=Be,g[1]=ke,g[2]=Pe,g[3]=Se,L.clearBufferuiv(L.COLOR,0,g)):(_[0]=Be,_[1]=ke,_[2]=Pe,_[3]=Se,L.clearBufferiv(L.COLOR,0,_))}else W|=L.COLOR_BUFFER_BIT}F&&(W|=L.DEPTH_BUFFER_BIT),H&&(W|=L.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),L.clear(W)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){t.removeEventListener("webglcontextlost",te,!1),t.removeEventListener("webglcontextrestored",_e,!1),t.removeEventListener("webglcontextcreationerror",ge,!1),De.dispose(),xe.dispose(),et.dispose(),we.dispose(),x.dispose(),O.dispose(),Q.dispose(),xt.dispose(),N.dispose(),Ae.dispose(),Z.dispose(),Z.removeEventListener("sessionstart",nl),Z.removeEventListener("sessionend",il),oi.stop()};function te(S){S.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),I=!0}function _e(){console.log("THREE.WebGLRenderer: Context Restored."),I=!1;const S=nt.autoReset,F=ye.enabled,H=ye.autoUpdate,W=ye.needsUpdate,B=ye.type;fe(),nt.autoReset=S,ye.enabled=F,ye.autoUpdate=H,ye.needsUpdate=W,ye.type=B}function ge(S){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",S.statusMessage)}function ze(S){const F=S.target;F.removeEventListener("dispose",ze),Tt(F)}function Tt(S){Gt(S),we.remove(S)}function Gt(S){const F=we.get(S).programs;F!==void 0&&(F.forEach(function(H){Ae.releaseProgram(H)}),S.isShaderMaterial&&Ae.releaseShaderCache(S))}this.renderBufferDirect=function(S,F,H,W,B,re){F===null&&(F=gt);const pe=B.isMesh&&B.matrixWorld.determinant()<0,ve=Th(S,F,H,W,B);Ee.setMaterial(W,pe);let Se=H.index,Be=1;if(W.wireframe===!0){if(Se=se.getWireframeAttribute(H),Se===void 0)return;Be=2}const ke=H.drawRange,Pe=H.attributes.position;let tt=ke.start*Be,ot=(ke.start+ke.count)*Be;re!==null&&(tt=Math.max(tt,re.start*Be),ot=Math.min(ot,(re.start+re.count)*Be)),Se!==null?(tt=Math.max(tt,0),ot=Math.min(ot,Se.count)):Pe!=null&&(tt=Math.max(tt,0),ot=Math.min(ot,Pe.count));const Rt=ot-tt;if(Rt<0||Rt===1/0)return;xt.setup(B,W,ve,H,Se);let wt,it=Me;if(Se!==null&&(wt=ee.get(Se),it=je,it.setIndex(wt)),B.isMesh)W.wireframe===!0?(Ee.setLineWidth(W.wireframeLinewidth*bt()),it.setMode(L.LINES)):it.setMode(L.TRIANGLES);else if(B.isLine){let Ie=W.linewidth;Ie===void 0&&(Ie=1),Ee.setLineWidth(Ie*bt()),B.isLineSegments?it.setMode(L.LINES):B.isLineLoop?it.setMode(L.LINE_LOOP):it.setMode(L.LINE_STRIP)}else B.isPoints?it.setMode(L.POINTS):B.isSprite&&it.setMode(L.TRIANGLES);if(B.isBatchedMesh)if(B._multiDrawInstances!==null)it.renderMultiDrawInstances(B._multiDrawStarts,B._multiDrawCounts,B._multiDrawCount,B._multiDrawInstances);else if(Te.get("WEBGL_multi_draw"))it.renderMultiDraw(B._multiDrawStarts,B._multiDrawCounts,B._multiDrawCount);else{const Ie=B._multiDrawStarts,kt=B._multiDrawCounts,lt=B._multiDrawCount,mn=Se?ee.get(Se).bytesPerElement:1,Ci=we.get(W).currentProgram.getUniforms();for(let Jt=0;Jt<lt;Jt++)Ci.setValue(L,"_gl_DrawID",Jt),it.render(Ie[Jt]/mn,kt[Jt])}else if(B.isInstancedMesh)it.renderInstances(tt,Rt,B.count);else if(H.isInstancedBufferGeometry){const Ie=H._maxInstanceCount!==void 0?H._maxInstanceCount:1/0,kt=Math.min(H.instanceCount,Ie);it.renderInstances(tt,Rt,kt)}else it.render(tt,Rt)};function ut(S,F,H){S.transparent===!0&&S.side===Pt&&S.forceSinglePass===!1?(S.side=Yt,S.needsUpdate=!0,Xs(S,F,H),S.side=ri,S.needsUpdate=!0,Xs(S,F,H),S.side=Pt):Xs(S,F,H)}this.compile=function(S,F,H=null){H===null&&(H=S),u=et.get(H),u.init(F),T.push(u),H.traverseVisible(function(B){B.isLight&&B.layers.test(F.layers)&&(u.pushLight(B),B.castShadow&&u.pushShadow(B))}),S!==H&&S.traverseVisible(function(B){B.isLight&&B.layers.test(F.layers)&&(u.pushLight(B),B.castShadow&&u.pushShadow(B))}),u.setupLights();const W=new Set;return S.traverse(function(B){if(!(B.isMesh||B.isPoints||B.isLine||B.isSprite))return;const re=B.material;if(re)if(Array.isArray(re))for(let pe=0;pe<re.length;pe++){const ve=re[pe];ut(ve,H,B),W.add(ve)}else ut(re,H,B),W.add(re)}),T.pop(),u=null,W},this.compileAsync=function(S,F,H=null){const W=this.compile(S,F,H);return new Promise(B=>{function re(){if(W.forEach(function(pe){we.get(pe).currentProgram.isReady()&&W.delete(pe)}),W.size===0){B(S);return}setTimeout(re,10)}Te.get("KHR_parallel_shader_compile")!==null?re():setTimeout(re,10)})};let pn=null;function Rn(S){pn&&pn(S)}function nl(){oi.stop()}function il(){oi.start()}const oi=new oh;oi.setAnimationLoop(Rn),typeof self<"u"&&oi.setContext(self),this.setAnimationLoop=function(S){pn=S,Z.setAnimationLoop(S),S===null?oi.stop():oi.start()},Z.addEventListener("sessionstart",nl),Z.addEventListener("sessionend",il),this.render=function(S,F){if(F!==void 0&&F.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(I===!0)return;if(S.matrixWorldAutoUpdate===!0&&S.updateMatrixWorld(),F.parent===null&&F.matrixWorldAutoUpdate===!0&&F.updateMatrixWorld(),Z.enabled===!0&&Z.isPresenting===!0&&(Z.cameraAutoUpdate===!0&&Z.updateCamera(F),F=Z.getCamera()),S.isScene===!0&&S.onBeforeRender(y,S,F,C),u=et.get(S,T.length),u.init(F),T.push(u),Le.multiplyMatrices(F.projectionMatrix,F.matrixWorldInverse),G.setFromProjectionMatrix(Le),ce=this.localClippingEnabled,ne=oe.init(this.clippingPlanes,ce),m=xe.get(S,b.length),m.init(),b.push(m),Z.enabled===!0&&Z.isPresenting===!0){const re=y.xr.getDepthSensingMesh();re!==null&&ea(re,F,-1/0,y.sortObjects)}ea(S,F,0,y.sortObjects),m.finish(),y.sortObjects===!0&&m.sort(le,U),Ye=Z.enabled===!1||Z.isPresenting===!1||Z.hasDepthSensing()===!1,Ye&&De.addToRenderList(m,S),this.info.render.frame++,ne===!0&&oe.beginShadows();const H=u.state.shadowsArray;ye.render(H,S,F),ne===!0&&oe.endShadows(),this.info.autoReset===!0&&this.info.reset();const W=m.opaque,B=m.transmissive;if(u.setupLights(),F.isArrayCamera){const re=F.cameras;if(B.length>0)for(let pe=0,ve=re.length;pe<ve;pe++){const Se=re[pe];rl(W,B,S,Se)}Ye&&De.render(S);for(let pe=0,ve=re.length;pe<ve;pe++){const Se=re[pe];sl(m,S,Se,Se.viewport)}}else B.length>0&&rl(W,B,S,F),Ye&&De.render(S),sl(m,S,F);C!==null&&P===0&&(w.updateMultisampleRenderTarget(C),w.updateRenderTargetMipmap(C)),S.isScene===!0&&S.onAfterRender(y,S,F),xt.resetDefaultState(),M=-1,v=null,T.pop(),T.length>0?(u=T[T.length-1],ne===!0&&oe.setGlobalState(y.clippingPlanes,u.state.camera)):u=null,b.pop(),b.length>0?m=b[b.length-1]:m=null};function ea(S,F,H,W){if(S.visible===!1)return;if(S.layers.test(F.layers)){if(S.isGroup)H=S.renderOrder;else if(S.isLOD)S.autoUpdate===!0&&S.update(F);else if(S.isLight)u.pushLight(S),S.castShadow&&u.pushShadow(S);else if(S.isSprite){if(!S.frustumCulled||G.intersectsSprite(S)){W&&Xe.setFromMatrixPosition(S.matrixWorld).applyMatrix4(Le);const pe=Q.update(S),ve=S.material;ve.visible&&m.push(S,pe,ve,H,Xe.z,null)}}else if((S.isMesh||S.isLine||S.isPoints)&&(!S.frustumCulled||G.intersectsObject(S))){const pe=Q.update(S),ve=S.material;if(W&&(S.boundingSphere!==void 0?(S.boundingSphere===null&&S.computeBoundingSphere(),Xe.copy(S.boundingSphere.center)):(pe.boundingSphere===null&&pe.computeBoundingSphere(),Xe.copy(pe.boundingSphere.center)),Xe.applyMatrix4(S.matrixWorld).applyMatrix4(Le)),Array.isArray(ve)){const Se=pe.groups;for(let Be=0,ke=Se.length;Be<ke;Be++){const Pe=Se[Be],tt=ve[Pe.materialIndex];tt&&tt.visible&&m.push(S,pe,tt,H,Xe.z,Pe)}}else ve.visible&&m.push(S,pe,ve,H,Xe.z,null)}}const re=S.children;for(let pe=0,ve=re.length;pe<ve;pe++)ea(re[pe],F,H,W)}function sl(S,F,H,W){const B=S.opaque,re=S.transmissive,pe=S.transparent;u.setupLightsView(H),ne===!0&&oe.setGlobalState(y.clippingPlanes,H),W&&Ee.viewport(D.copy(W)),B.length>0&&Ws(B,F,H),re.length>0&&Ws(re,F,H),pe.length>0&&Ws(pe,F,H),Ee.buffers.depth.setTest(!0),Ee.buffers.depth.setMask(!0),Ee.buffers.color.setMask(!0),Ee.setPolygonOffset(!1)}function rl(S,F,H,W){if((H.isScene===!0?H.overrideMaterial:null)!==null)return;u.state.transmissionRenderTarget[W.id]===void 0&&(u.state.transmissionRenderTarget[W.id]=new Ei(1,1,{generateMipmaps:!0,type:Te.has("EXT_color_buffer_half_float")||Te.has("EXT_color_buffer_float")?ks:Hn,minFilter:ti,samples:4,stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:at.workingColorSpace}));const re=u.state.transmissionRenderTarget[W.id],pe=W.viewport||D;re.setSize(pe.z*y.transmissionResolutionScale,pe.w*y.transmissionResolutionScale);const ve=y.getRenderTarget();y.setRenderTarget(re),y.getClearColor(J),X=y.getClearAlpha(),X<1&&y.setClearColor(16777215,.5),y.clear(),Ye&&De.render(H);const Se=y.toneMapping;y.toneMapping=ii;const Be=W.viewport;if(W.viewport!==void 0&&(W.viewport=void 0),u.setupLightsView(W),ne===!0&&oe.setGlobalState(y.clippingPlanes,W),Ws(S,H,W),w.updateMultisampleRenderTarget(re),w.updateRenderTargetMipmap(re),Te.has("WEBGL_multisampled_render_to_texture")===!1){let ke=!1;for(let Pe=0,tt=F.length;Pe<tt;Pe++){const ot=F[Pe],Rt=ot.object,wt=ot.geometry,it=ot.material,Ie=ot.group;if(it.side===Pt&&Rt.layers.test(W.layers)){const kt=it.side;it.side=Yt,it.needsUpdate=!0,al(Rt,H,W,wt,it,Ie),it.side=kt,it.needsUpdate=!0,ke=!0}}ke===!0&&(w.updateMultisampleRenderTarget(re),w.updateRenderTargetMipmap(re))}y.setRenderTarget(ve),y.setClearColor(J,X),Be!==void 0&&(W.viewport=Be),y.toneMapping=Se}function Ws(S,F,H){const W=F.isScene===!0?F.overrideMaterial:null;for(let B=0,re=S.length;B<re;B++){const pe=S[B],ve=pe.object,Se=pe.geometry,Be=W===null?pe.material:W,ke=pe.group;ve.layers.test(H.layers)&&al(ve,F,H,Se,Be,ke)}}function al(S,F,H,W,B,re){S.onBeforeRender(y,F,H,W,B,re),S.modelViewMatrix.multiplyMatrices(H.matrixWorldInverse,S.matrixWorld),S.normalMatrix.getNormalMatrix(S.modelViewMatrix),B.onBeforeRender(y,F,H,W,S,re),B.transparent===!0&&B.side===Pt&&B.forceSinglePass===!1?(B.side=Yt,B.needsUpdate=!0,y.renderBufferDirect(H,F,W,B,S,re),B.side=ri,B.needsUpdate=!0,y.renderBufferDirect(H,F,W,B,S,re),B.side=Pt):y.renderBufferDirect(H,F,W,B,S,re),S.onAfterRender(y,F,H,W,B,re)}function Xs(S,F,H){F.isScene!==!0&&(F=gt);const W=we.get(S),B=u.state.lights,re=u.state.shadowsArray,pe=B.state.version,ve=Ae.getParameters(S,B.state,re,F,H),Se=Ae.getProgramCacheKey(ve);let Be=W.programs;W.environment=S.isMeshStandardMaterial?F.environment:null,W.fog=F.fog,W.envMap=(S.isMeshStandardMaterial?O:x).get(S.envMap||W.environment),W.envMapRotation=W.environment!==null&&S.envMap===null?F.environmentRotation:S.envMapRotation,Be===void 0&&(S.addEventListener("dispose",ze),Be=new Map,W.programs=Be);let ke=Be.get(Se);if(ke!==void 0){if(W.currentProgram===ke&&W.lightsStateVersion===pe)return ll(S,ve),ke}else ve.uniforms=Ae.getUniforms(S),S.onBeforeCompile(ve,y),ke=Ae.acquireProgram(ve,Se),Be.set(Se,ke),W.uniforms=ve.uniforms;const Pe=W.uniforms;return(!S.isShaderMaterial&&!S.isRawShaderMaterial||S.clipping===!0)&&(Pe.clippingPlanes=oe.uniform),ll(S,ve),W.needsLights=Ah(S),W.lightsStateVersion=pe,W.needsLights&&(Pe.ambientLightColor.value=B.state.ambient,Pe.lightProbe.value=B.state.probe,Pe.directionalLights.value=B.state.directional,Pe.directionalLightShadows.value=B.state.directionalShadow,Pe.spotLights.value=B.state.spot,Pe.spotLightShadows.value=B.state.spotShadow,Pe.rectAreaLights.value=B.state.rectArea,Pe.ltc_1.value=B.state.rectAreaLTC1,Pe.ltc_2.value=B.state.rectAreaLTC2,Pe.pointLights.value=B.state.point,Pe.pointLightShadows.value=B.state.pointShadow,Pe.hemisphereLights.value=B.state.hemi,Pe.directionalShadowMap.value=B.state.directionalShadowMap,Pe.directionalShadowMatrix.value=B.state.directionalShadowMatrix,Pe.spotShadowMap.value=B.state.spotShadowMap,Pe.spotLightMatrix.value=B.state.spotLightMatrix,Pe.spotLightMap.value=B.state.spotLightMap,Pe.pointShadowMap.value=B.state.pointShadowMap,Pe.pointShadowMatrix.value=B.state.pointShadowMatrix),W.currentProgram=ke,W.uniformsList=null,ke}function ol(S){if(S.uniformsList===null){const F=S.currentProgram.getUniforms();S.uniformsList=Ir.seqWithValue(F.seq,S.uniforms)}return S.uniformsList}function ll(S,F){const H=we.get(S);H.outputColorSpace=F.outputColorSpace,H.batching=F.batching,H.batchingColor=F.batchingColor,H.instancing=F.instancing,H.instancingColor=F.instancingColor,H.instancingMorph=F.instancingMorph,H.skinning=F.skinning,H.morphTargets=F.morphTargets,H.morphNormals=F.morphNormals,H.morphColors=F.morphColors,H.morphTargetsCount=F.morphTargetsCount,H.numClippingPlanes=F.numClippingPlanes,H.numIntersection=F.numClipIntersection,H.vertexAlphas=F.vertexAlphas,H.vertexTangents=F.vertexTangents,H.toneMapping=F.toneMapping}function Th(S,F,H,W,B){F.isScene!==!0&&(F=gt),w.resetTextureUnits();const re=F.fog,pe=W.isMeshStandardMaterial?F.environment:null,ve=C===null?y.outputColorSpace:C.isXRRenderTarget===!0?C.texture.colorSpace:cs,Se=(W.isMeshStandardMaterial?O:x).get(W.envMap||pe),Be=W.vertexColors===!0&&!!H.attributes.color&&H.attributes.color.itemSize===4,ke=!!H.attributes.tangent&&(!!W.normalMap||W.anisotropy>0),Pe=!!H.morphAttributes.position,tt=!!H.morphAttributes.normal,ot=!!H.morphAttributes.color;let Rt=ii;W.toneMapped&&(C===null||C.isXRRenderTarget===!0)&&(Rt=y.toneMapping);const wt=H.morphAttributes.position||H.morphAttributes.normal||H.morphAttributes.color,it=wt!==void 0?wt.length:0,Ie=we.get(W),kt=u.state.lights;if(ne===!0&&(ce===!0||S!==v)){const Xt=S===v&&W.id===M;oe.setState(W,S,Xt)}let lt=!1;W.version===Ie.__version?(Ie.needsLights&&Ie.lightsStateVersion!==kt.state.version||Ie.outputColorSpace!==ve||B.isBatchedMesh&&Ie.batching===!1||!B.isBatchedMesh&&Ie.batching===!0||B.isBatchedMesh&&Ie.batchingColor===!0&&B.colorTexture===null||B.isBatchedMesh&&Ie.batchingColor===!1&&B.colorTexture!==null||B.isInstancedMesh&&Ie.instancing===!1||!B.isInstancedMesh&&Ie.instancing===!0||B.isSkinnedMesh&&Ie.skinning===!1||!B.isSkinnedMesh&&Ie.skinning===!0||B.isInstancedMesh&&Ie.instancingColor===!0&&B.instanceColor===null||B.isInstancedMesh&&Ie.instancingColor===!1&&B.instanceColor!==null||B.isInstancedMesh&&Ie.instancingMorph===!0&&B.morphTexture===null||B.isInstancedMesh&&Ie.instancingMorph===!1&&B.morphTexture!==null||Ie.envMap!==Se||W.fog===!0&&Ie.fog!==re||Ie.numClippingPlanes!==void 0&&(Ie.numClippingPlanes!==oe.numPlanes||Ie.numIntersection!==oe.numIntersection)||Ie.vertexAlphas!==Be||Ie.vertexTangents!==ke||Ie.morphTargets!==Pe||Ie.morphNormals!==tt||Ie.morphColors!==ot||Ie.toneMapping!==Rt||Ie.morphTargetsCount!==it)&&(lt=!0):(lt=!0,Ie.__version=W.version);let mn=Ie.currentProgram;lt===!0&&(mn=Xs(W,F,B));let Ci=!1,Jt=!1,ms=!1;const St=mn.getUniforms(),on=Ie.uniforms;if(Ee.useProgram(mn.program)&&(Ci=!0,Jt=!0,ms=!0),W.id!==M&&(M=W.id,Jt=!0),Ci||v!==S){Ee.buffers.depth.getReversed()?(de.copy(S.projectionMatrix),Ud(de),Nd(de),St.setValue(L,"projectionMatrix",de)):St.setValue(L,"projectionMatrix",S.projectionMatrix),St.setValue(L,"viewMatrix",S.matrixWorldInverse);const Zt=St.map.cameraPosition;Zt!==void 0&&Zt.setValue(L,Ne.setFromMatrixPosition(S.matrixWorld)),Ce.logarithmicDepthBuffer&&St.setValue(L,"logDepthBufFC",2/(Math.log(S.far+1)/Math.LN2)),(W.isMeshPhongMaterial||W.isMeshToonMaterial||W.isMeshLambertMaterial||W.isMeshBasicMaterial||W.isMeshStandardMaterial||W.isShaderMaterial)&&St.setValue(L,"isOrthographic",S.isOrthographicCamera===!0),v!==S&&(v=S,Jt=!0,ms=!0)}if(B.isSkinnedMesh){St.setOptional(L,B,"bindMatrix"),St.setOptional(L,B,"bindMatrixInverse");const Xt=B.skeleton;Xt&&(Xt.boneTexture===null&&Xt.computeBoneTexture(),St.setValue(L,"boneTexture",Xt.boneTexture,w))}B.isBatchedMesh&&(St.setOptional(L,B,"batchingTexture"),St.setValue(L,"batchingTexture",B._matricesTexture,w),St.setOptional(L,B,"batchingIdTexture"),St.setValue(L,"batchingIdTexture",B._indirectTexture,w),St.setOptional(L,B,"batchingColorTexture"),B._colorsTexture!==null&&St.setValue(L,"batchingColorTexture",B._colorsTexture,w));const ln=H.morphAttributes;if((ln.position!==void 0||ln.normal!==void 0||ln.color!==void 0)&&Fe.update(B,H,mn),(Jt||Ie.receiveShadow!==B.receiveShadow)&&(Ie.receiveShadow=B.receiveShadow,St.setValue(L,"receiveShadow",B.receiveShadow)),W.isMeshGouraudMaterial&&W.envMap!==null&&(on.envMap.value=Se,on.flipEnvMap.value=Se.isCubeTexture&&Se.isRenderTargetTexture===!1?-1:1),W.isMeshStandardMaterial&&W.envMap===null&&F.environment!==null&&(on.envMapIntensity.value=F.environmentIntensity),Jt&&(St.setValue(L,"toneMappingExposure",y.toneMappingExposure),Ie.needsLights&&wh(on,ms),re&&W.fog===!0&&me.refreshFogUniforms(on,re),me.refreshMaterialUniforms(on,W,$,ie,u.state.transmissionRenderTarget[S.id]),Ir.upload(L,ol(Ie),on,w)),W.isShaderMaterial&&W.uniformsNeedUpdate===!0&&(Ir.upload(L,ol(Ie),on,w),W.uniformsNeedUpdate=!1),W.isSpriteMaterial&&St.setValue(L,"center",B.center),St.setValue(L,"modelViewMatrix",B.modelViewMatrix),St.setValue(L,"normalMatrix",B.normalMatrix),St.setValue(L,"modelMatrix",B.matrixWorld),W.isShaderMaterial||W.isRawShaderMaterial){const Xt=W.uniformsGroups;for(let Zt=0,ta=Xt.length;Zt<ta;Zt++){const li=Xt[Zt];N.update(li,mn),N.bind(li,mn)}}return mn}function wh(S,F){S.ambientLightColor.needsUpdate=F,S.lightProbe.needsUpdate=F,S.directionalLights.needsUpdate=F,S.directionalLightShadows.needsUpdate=F,S.pointLights.needsUpdate=F,S.pointLightShadows.needsUpdate=F,S.spotLights.needsUpdate=F,S.spotLightShadows.needsUpdate=F,S.rectAreaLights.needsUpdate=F,S.hemisphereLights.needsUpdate=F}function Ah(S){return S.isMeshLambertMaterial||S.isMeshToonMaterial||S.isMeshPhongMaterial||S.isMeshStandardMaterial||S.isShadowMaterial||S.isShaderMaterial&&S.lights===!0}this.getActiveCubeFace=function(){return R},this.getActiveMipmapLevel=function(){return P},this.getRenderTarget=function(){return C},this.setRenderTargetTextures=function(S,F,H){we.get(S.texture).__webglTexture=F,we.get(S.depthTexture).__webglTexture=H;const W=we.get(S);W.__hasExternalTextures=!0,W.__autoAllocateDepthBuffer=H===void 0,W.__autoAllocateDepthBuffer||Te.has("WEBGL_multisampled_render_to_texture")===!0&&(console.warn("THREE.WebGLRenderer: Render-to-texture extension was disabled because an external texture was provided"),W.__useRenderToTexture=!1)},this.setRenderTargetFramebuffer=function(S,F){const H=we.get(S);H.__webglFramebuffer=F,H.__useDefaultFramebuffer=F===void 0};const Rh=L.createFramebuffer();this.setRenderTarget=function(S,F=0,H=0){C=S,R=F,P=H;let W=!0,B=null,re=!1,pe=!1;if(S){const Se=we.get(S);if(Se.__useDefaultFramebuffer!==void 0)Ee.bindFramebuffer(L.FRAMEBUFFER,null),W=!1;else if(Se.__webglFramebuffer===void 0)w.setupRenderTarget(S);else if(Se.__hasExternalTextures)w.rebindTextures(S,we.get(S.texture).__webglTexture,we.get(S.depthTexture).__webglTexture);else if(S.depthBuffer){const Pe=S.depthTexture;if(Se.__boundDepthTexture!==Pe){if(Pe!==null&&we.has(Pe)&&(S.width!==Pe.image.width||S.height!==Pe.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");w.setupDepthRenderbuffer(S)}}const Be=S.texture;(Be.isData3DTexture||Be.isDataArrayTexture||Be.isCompressedArrayTexture)&&(pe=!0);const ke=we.get(S).__webglFramebuffer;S.isWebGLCubeRenderTarget?(Array.isArray(ke[F])?B=ke[F][H]:B=ke[F],re=!0):S.samples>0&&w.useMultisampledRTT(S)===!1?B=we.get(S).__webglMultisampledFramebuffer:Array.isArray(ke)?B=ke[H]:B=ke,D.copy(S.viewport),V.copy(S.scissor),z=S.scissorTest}else D.copy(Y).multiplyScalar($).floor(),V.copy(q).multiplyScalar($).floor(),z=be;if(H!==0&&(B=Rh),Ee.bindFramebuffer(L.FRAMEBUFFER,B)&&W&&Ee.drawBuffers(S,B),Ee.viewport(D),Ee.scissor(V),Ee.setScissorTest(z),re){const Se=we.get(S.texture);L.framebufferTexture2D(L.FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_CUBE_MAP_POSITIVE_X+F,Se.__webglTexture,H)}else if(pe){const Se=we.get(S.texture),Be=F;L.framebufferTextureLayer(L.FRAMEBUFFER,L.COLOR_ATTACHMENT0,Se.__webglTexture,H,Be)}else if(S!==null&&H!==0){const Se=we.get(S.texture);L.framebufferTexture2D(L.FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_2D,Se.__webglTexture,H)}M=-1},this.readRenderTargetPixels=function(S,F,H,W,B,re,pe){if(!(S&&S.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let ve=we.get(S).__webglFramebuffer;if(S.isWebGLCubeRenderTarget&&pe!==void 0&&(ve=ve[pe]),ve){Ee.bindFramebuffer(L.FRAMEBUFFER,ve);try{const Se=S.texture,Be=Se.format,ke=Se.type;if(!Ce.textureFormatReadable(Be)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(!Ce.textureTypeReadable(ke)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}F>=0&&F<=S.width-W&&H>=0&&H<=S.height-B&&L.readPixels(F,H,W,B,Ve.convert(Be),Ve.convert(ke),re)}finally{const Se=C!==null?we.get(C).__webglFramebuffer:null;Ee.bindFramebuffer(L.FRAMEBUFFER,Se)}}},this.readRenderTargetPixelsAsync=async function(S,F,H,W,B,re,pe){if(!(S&&S.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let ve=we.get(S).__webglFramebuffer;if(S.isWebGLCubeRenderTarget&&pe!==void 0&&(ve=ve[pe]),ve){const Se=S.texture,Be=Se.format,ke=Se.type;if(!Ce.textureFormatReadable(Be))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!Ce.textureTypeReadable(ke))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");if(F>=0&&F<=S.width-W&&H>=0&&H<=S.height-B){Ee.bindFramebuffer(L.FRAMEBUFFER,ve);const Pe=L.createBuffer();L.bindBuffer(L.PIXEL_PACK_BUFFER,Pe),L.bufferData(L.PIXEL_PACK_BUFFER,re.byteLength,L.STREAM_READ),L.readPixels(F,H,W,B,Ve.convert(Be),Ve.convert(ke),0);const tt=C!==null?we.get(C).__webglFramebuffer:null;Ee.bindFramebuffer(L.FRAMEBUFFER,tt);const ot=L.fenceSync(L.SYNC_GPU_COMMANDS_COMPLETE,0);return L.flush(),await Dd(L,ot,4),L.bindBuffer(L.PIXEL_PACK_BUFFER,Pe),L.getBufferSubData(L.PIXEL_PACK_BUFFER,0,re),L.deleteBuffer(Pe),L.deleteSync(ot),re}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")}},this.copyFramebufferToTexture=function(S,F=null,H=0){S.isTexture!==!0&&(ji("WebGLRenderer: copyFramebufferToTexture function signature has changed."),F=arguments[0]||null,S=arguments[1]);const W=Math.pow(2,-H),B=Math.floor(S.image.width*W),re=Math.floor(S.image.height*W),pe=F!==null?F.x:0,ve=F!==null?F.y:0;w.setTexture2D(S,0),L.copyTexSubImage2D(L.TEXTURE_2D,H,0,0,pe,ve,B,re),Ee.unbindTexture()};const Ch=L.createFramebuffer(),Ph=L.createFramebuffer();this.copyTextureToTexture=function(S,F,H=null,W=null,B=0,re=null){S.isTexture!==!0&&(ji("WebGLRenderer: copyTextureToTexture function signature has changed."),W=arguments[0]||null,S=arguments[1],F=arguments[2],re=arguments[3]||0,H=null),re===null&&(B!==0?(ji("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."),re=B,B=0):re=0);let pe,ve,Se,Be,ke,Pe,tt,ot,Rt;const wt=S.isCompressedTexture?S.mipmaps[re]:S.image;if(H!==null)pe=H.max.x-H.min.x,ve=H.max.y-H.min.y,Se=H.isBox3?H.max.z-H.min.z:1,Be=H.min.x,ke=H.min.y,Pe=H.isBox3?H.min.z:0;else{const ln=Math.pow(2,-B);pe=Math.floor(wt.width*ln),ve=Math.floor(wt.height*ln),S.isDataArrayTexture?Se=wt.depth:S.isData3DTexture?Se=Math.floor(wt.depth*ln):Se=1,Be=0,ke=0,Pe=0}W!==null?(tt=W.x,ot=W.y,Rt=W.z):(tt=0,ot=0,Rt=0);const it=Ve.convert(F.format),Ie=Ve.convert(F.type);let kt;F.isData3DTexture?(w.setTexture3D(F,0),kt=L.TEXTURE_3D):F.isDataArrayTexture||F.isCompressedArrayTexture?(w.setTexture2DArray(F,0),kt=L.TEXTURE_2D_ARRAY):(w.setTexture2D(F,0),kt=L.TEXTURE_2D),L.pixelStorei(L.UNPACK_FLIP_Y_WEBGL,F.flipY),L.pixelStorei(L.UNPACK_PREMULTIPLY_ALPHA_WEBGL,F.premultiplyAlpha),L.pixelStorei(L.UNPACK_ALIGNMENT,F.unpackAlignment);const lt=L.getParameter(L.UNPACK_ROW_LENGTH),mn=L.getParameter(L.UNPACK_IMAGE_HEIGHT),Ci=L.getParameter(L.UNPACK_SKIP_PIXELS),Jt=L.getParameter(L.UNPACK_SKIP_ROWS),ms=L.getParameter(L.UNPACK_SKIP_IMAGES);L.pixelStorei(L.UNPACK_ROW_LENGTH,wt.width),L.pixelStorei(L.UNPACK_IMAGE_HEIGHT,wt.height),L.pixelStorei(L.UNPACK_SKIP_PIXELS,Be),L.pixelStorei(L.UNPACK_SKIP_ROWS,ke),L.pixelStorei(L.UNPACK_SKIP_IMAGES,Pe);const St=S.isDataArrayTexture||S.isData3DTexture,on=F.isDataArrayTexture||F.isData3DTexture;if(S.isDepthTexture){const ln=we.get(S),Xt=we.get(F),Zt=we.get(ln.__renderTarget),ta=we.get(Xt.__renderTarget);Ee.bindFramebuffer(L.READ_FRAMEBUFFER,Zt.__webglFramebuffer),Ee.bindFramebuffer(L.DRAW_FRAMEBUFFER,ta.__webglFramebuffer);for(let li=0;li<Se;li++)St&&(L.framebufferTextureLayer(L.READ_FRAMEBUFFER,L.COLOR_ATTACHMENT0,we.get(S).__webglTexture,B,Pe+li),L.framebufferTextureLayer(L.DRAW_FRAMEBUFFER,L.COLOR_ATTACHMENT0,we.get(F).__webglTexture,re,Rt+li)),L.blitFramebuffer(Be,ke,pe,ve,tt,ot,pe,ve,L.DEPTH_BUFFER_BIT,L.NEAREST);Ee.bindFramebuffer(L.READ_FRAMEBUFFER,null),Ee.bindFramebuffer(L.DRAW_FRAMEBUFFER,null)}else if(B!==0||S.isRenderTargetTexture||we.has(S)){const ln=we.get(S),Xt=we.get(F);Ee.bindFramebuffer(L.READ_FRAMEBUFFER,Ch),Ee.bindFramebuffer(L.DRAW_FRAMEBUFFER,Ph);for(let Zt=0;Zt<Se;Zt++)St?L.framebufferTextureLayer(L.READ_FRAMEBUFFER,L.COLOR_ATTACHMENT0,ln.__webglTexture,B,Pe+Zt):L.framebufferTexture2D(L.READ_FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_2D,ln.__webglTexture,B),on?L.framebufferTextureLayer(L.DRAW_FRAMEBUFFER,L.COLOR_ATTACHMENT0,Xt.__webglTexture,re,Rt+Zt):L.framebufferTexture2D(L.DRAW_FRAMEBUFFER,L.COLOR_ATTACHMENT0,L.TEXTURE_2D,Xt.__webglTexture,re),B!==0?L.blitFramebuffer(Be,ke,pe,ve,tt,ot,pe,ve,L.COLOR_BUFFER_BIT,L.NEAREST):on?L.copyTexSubImage3D(kt,re,tt,ot,Rt+Zt,Be,ke,pe,ve):L.copyTexSubImage2D(kt,re,tt,ot,Be,ke,pe,ve);Ee.bindFramebuffer(L.READ_FRAMEBUFFER,null),Ee.bindFramebuffer(L.DRAW_FRAMEBUFFER,null)}else on?S.isDataTexture||S.isData3DTexture?L.texSubImage3D(kt,re,tt,ot,Rt,pe,ve,Se,it,Ie,wt.data):F.isCompressedArrayTexture?L.compressedTexSubImage3D(kt,re,tt,ot,Rt,pe,ve,Se,it,wt.data):L.texSubImage3D(kt,re,tt,ot,Rt,pe,ve,Se,it,Ie,wt):S.isDataTexture?L.texSubImage2D(L.TEXTURE_2D,re,tt,ot,pe,ve,it,Ie,wt.data):S.isCompressedTexture?L.compressedTexSubImage2D(L.TEXTURE_2D,re,tt,ot,wt.width,wt.height,it,wt.data):L.texSubImage2D(L.TEXTURE_2D,re,tt,ot,pe,ve,it,Ie,wt);L.pixelStorei(L.UNPACK_ROW_LENGTH,lt),L.pixelStorei(L.UNPACK_IMAGE_HEIGHT,mn),L.pixelStorei(L.UNPACK_SKIP_PIXELS,Ci),L.pixelStorei(L.UNPACK_SKIP_ROWS,Jt),L.pixelStorei(L.UNPACK_SKIP_IMAGES,ms),re===0&&F.generateMipmaps&&L.generateMipmap(kt),Ee.unbindTexture()},this.copyTextureToTexture3D=function(S,F,H=null,W=null,B=0){return S.isTexture!==!0&&(ji("WebGLRenderer: copyTextureToTexture3D function signature has changed."),H=arguments[0]||null,W=arguments[1]||null,S=arguments[2],F=arguments[3],B=arguments[4]||0),ji('WebGLRenderer: copyTextureToTexture3D function has been deprecated. Use "copyTextureToTexture" instead.'),this.copyTextureToTexture(S,F,H,W,B)},this.initRenderTarget=function(S){we.get(S).__webglFramebuffer===void 0&&w.setupRenderTarget(S)},this.initTexture=function(S){S.isCubeTexture?w.setTextureCube(S,0):S.isData3DTexture?w.setTexture3D(S,0):S.isDataArrayTexture||S.isCompressedArrayTexture?w.setTexture2DArray(S,0):w.setTexture2D(S,0),Ee.unbindTexture()},this.resetState=function(){R=0,P=0,C=null,Ee.reset(),xt.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return On}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;const t=this.getContext();t.drawingBufferColorspace=at._getDrawingBufferColorSpace(e),t.unpackColorSpace=at._getUnpackColorSpace()}}class tg{constructor(){this.ctx=null,this.master=null,this.volume=.75,this.noiseBuffer=null}init(){if(!this.ctx){const e=window.AudioContext||window.webkitAudioContext;this.ctx=new e,this.master=this.ctx.createGain(),this.master.gain.value=this.volume,this.master.connect(this.ctx.destination),this.noiseBuffer=this.createNoiseBuffer(2)}this.ctx.state==="suspended"&&this.ctx.resume().catch(()=>{})}setVolume(e){this.volume=Math.max(0,Math.min(1,e)),this.master&&(this.master.gain.value=this.volume)}createNoiseBuffer(e){const t=this.ctx.sampleRate,n=Math.floor(t*e),s=this.ctx.createBuffer(1,n,t),r=s.getChannelData(0);for(let a=0;a<n;a++)r[a]=Math.random()*2-1;return s}playShot(e){this.init();const t=this.ctx.currentTime,n=this.ctx.createBufferSource();n.buffer=this.noiseBuffer;const s=this.ctx.createBiquadFilter(),r=this.ctx.createGain(),a=this.ctx.createOscillator(),o=this.ctx.createGain();e==="m4a1"?(s.type="bandpass",s.frequency.setValueAtTime(1600,t),s.frequency.exponentialRampToValueAtTime(360,t+.14),s.Q.value=.8,r.gain.setValueAtTime(.65,t),r.gain.exponentialRampToValueAtTime(.001,t+.16),a.type="triangle",a.frequency.setValueAtTime(190,t),a.frequency.exponentialRampToValueAtTime(48,t+.09),o.gain.setValueAtTime(.55,t),o.gain.exponentialRampToValueAtTime(.001,t+.1)):e==="shotgun"?(s.type="lowpass",s.frequency.setValueAtTime(2200,t),s.frequency.exponentialRampToValueAtTime(210,t+.34),r.gain.setValueAtTime(.95,t),r.gain.exponentialRampToValueAtTime(.001,t+.36),a.type="sine",a.frequency.setValueAtTime(135,t),a.frequency.exponentialRampToValueAtTime(32,t+.24),o.gain.setValueAtTime(.9,t),o.gain.exponentialRampToValueAtTime(.001,t+.26)):e==="awp"?(s.type="bandpass",s.frequency.setValueAtTime(2600,t),s.frequency.exponentialRampToValueAtTime(280,t+.45),s.Q.value=.6,r.gain.setValueAtTime(1,t),r.gain.exponentialRampToValueAtTime(.001,t+.52),a.type="sawtooth",a.frequency.setValueAtTime(165,t),a.frequency.exponentialRampToValueAtTime(28,t+.3),o.gain.setValueAtTime(.85,t),o.gain.exponentialRampToValueAtTime(.001,t+.32)):(s.type="highpass",s.frequency.setValueAtTime(700,t),r.gain.setValueAtTime(.55,t),r.gain.exponentialRampToValueAtTime(.001,t+.11),a.type="triangle",a.frequency.setValueAtTime(240,t),a.frequency.exponentialRampToValueAtTime(60,t+.07),o.gain.setValueAtTime(.45,t),o.gain.exponentialRampToValueAtTime(.001,t+.08)),n.connect(s),s.connect(r),r.connect(this.master),a.connect(o),o.connect(this.master),n.start(t),n.stop(t+.55),a.start(t),a.stop(t+.35);const l=this.ctx.createBufferSource();l.buffer=this.noiseBuffer;const c=this.ctx.createBiquadFilter();c.type="lowpass",c.frequency.setValueAtTime(e==="awp"?720:520,t+.06);const h=this.ctx.createGain();h.gain.setValueAtTime(e==="awp"?.28:.14,t+.06),h.gain.exponentialRampToValueAtTime(.001,t+(e==="awp"?.72:.34)),l.connect(c),c.connect(h),h.connect(this.master),l.start(t+.05),l.stop(t+.75),this.playShellClink(t+.32+Math.random()*.12)}playShellClink(e){if(!this.ctx)return;const t=this.ctx.createOscillator(),n=this.ctx.createGain();t.type="sine";const s=3600+Math.random()*750;t.frequency.setValueAtTime(s,e),t.frequency.exponentialRampToValueAtTime(s*.82,e+.035),n.gain.setValueAtTime(.038,e),n.gain.exponentialRampToValueAtTime(5e-4,e+.04),t.connect(n),n.connect(this.master),t.start(e),t.stop(e+.045)}playLandThud(){this.init();const e=this.ctx.currentTime,t=this.ctx.createOscillator(),n=this.ctx.createGain();t.type="sine",t.frequency.setValueAtTime(95,e),t.frequency.exponentialRampToValueAtTime(34,e+.1),n.gain.setValueAtTime(.24,e),n.gain.exponentialRampToValueAtTime(.001,e+.11),t.connect(n),n.connect(this.master),t.start(e),t.stop(e+.12)}playEnemyShot(e=18){this.init();const t=this.ctx.currentTime,n=Math.max(.06,Math.min(.45,10/Math.max(4,e))),s=this.ctx.createBufferSource();s.buffer=this.noiseBuffer;const r=this.ctx.createBiquadFilter();r.type="bandpass",r.frequency.setValueAtTime(1100,t),r.frequency.exponentialRampToValueAtTime(300,t+.12);const a=this.ctx.createGain();a.gain.setValueAtTime(n,t),a.gain.exponentialRampToValueAtTime(.001,t+.14),s.connect(r),r.connect(a),a.connect(this.master),s.start(t),s.stop(t+.16)}playHitmarker(e=!1){this.init();const t=this.ctx.currentTime,n=this.ctx.createOscillator(),s=this.ctx.createGain();e?(n.type="sine",n.frequency.setValueAtTime(2300,t),n.frequency.exponentialRampToValueAtTime(1450,t+.11),s.gain.setValueAtTime(.42,t),s.gain.exponentialRampToValueAtTime(.001,t+.13)):(n.type="triangle",n.frequency.setValueAtTime(1150,t),n.frequency.exponentialRampToValueAtTime(620,t+.055),s.gain.setValueAtTime(.28,t),s.gain.exponentialRampToValueAtTime(.001,t+.06)),n.connect(s),s.connect(this.master),n.start(t),n.stop(t+.15)}playReload(){this.init();const e=this.ctx.currentTime,t=[0,.35,.72],n=[480,720,960];t.forEach((s,r)=>{const a=this.ctx.createOscillator(),o=this.ctx.createGain();a.type="square",a.frequency.setValueAtTime(n[r],e+s),a.frequency.exponentialRampToValueAtTime(n[r]*.6,e+s+.05),o.gain.setValueAtTime(.14,e+s),o.gain.exponentialRampToValueAtTime(.001,e+s+.06),a.connect(o),o.connect(this.master),a.start(e+s),a.stop(e+s+.07)})}playEmptyClick(){this.init();const e=this.ctx.currentTime,t=this.ctx.createOscillator(),n=this.ctx.createGain();t.type="square",t.frequency.setValueAtTime(1200,e),n.gain.setValueAtTime(.12,e),n.gain.exponentialRampToValueAtTime(.001,e+.03),t.connect(n),n.connect(this.master),t.start(e),t.stop(e+.035)}playExplosion(){this.init();const e=this.ctx.currentTime,t=this.ctx.createBufferSource();t.buffer=this.noiseBuffer;const n=this.ctx.createBiquadFilter();n.type="lowpass",n.frequency.setValueAtTime(900,e),n.frequency.exponentialRampToValueAtTime(65,e+.9);const s=this.ctx.createGain();s.gain.setValueAtTime(1,e),s.gain.exponentialRampToValueAtTime(.001,e+1.05);const r=this.ctx.createOscillator(),a=this.ctx.createGain();r.type="sine",r.frequency.setValueAtTime(95,e),r.frequency.exponentialRampToValueAtTime(22,e+.65),a.gain.setValueAtTime(.95,e),a.gain.exponentialRampToValueAtTime(.001,e+.7),t.connect(n),n.connect(s),s.connect(this.master),r.connect(a),a.connect(this.master),t.start(e),t.stop(e+1.1),r.start(e),r.stop(e+.75)}playFootstep(e=!1){this.init();const t=this.ctx.currentTime,n=this.ctx.createBufferSource();n.buffer=this.noiseBuffer;const s=this.ctx.createBiquadFilter();s.type="lowpass",s.frequency.value=e?380:260;const r=this.ctx.createGain();r.gain.setValueAtTime(e?.14:.08,t),r.gain.exponentialRampToValueAtTime(.001,t+.075),n.connect(s),s.connect(r),r.connect(this.master),n.start(t),n.stop(t+.08)}playPickup(){this.init();const e=this.ctx.currentTime;[520,780].forEach((t,n)=>{const s=this.ctx.createOscillator(),r=this.ctx.createGain();s.type="sine",s.frequency.setValueAtTime(t,e+n*.07),r.gain.setValueAtTime(.18,e+n*.07),r.gain.exponentialRampToValueAtTime(.001,e+n*.07+.12),s.connect(r),r.connect(this.master),s.start(e+n*.07),s.stop(e+n*.07+.14)})}playPlayerHurt(){this.init();const e=this.ctx.currentTime,t=this.ctx.createOscillator(),n=this.ctx.createGain();t.type="sawtooth",t.frequency.setValueAtTime(140,e),t.frequency.exponentialRampToValueAtTime(55,e+.16),n.gain.setValueAtTime(.32,e),n.gain.exponentialRampToValueAtTime(.001,e+.18),t.connect(n),n.connect(this.master),t.start(e),t.stop(e+.2)}}const Lt=new tg;function an(i,e){const t=document.createElement("canvas");return t.width=i,t.height=e,t}function An(i,e=1,t=1,n=!0){const s=new wi(i);return s.wrapS=Fs,s.wrapT=Fs,s.repeat.set(e,t),n&&(s.colorSpace=Ut),s.anisotropy=4,s.generateMipmaps=!0,s.minFilter=ti,s}function ng(i=14,e=14){const t=an(512,512),n=t.getContext("2d"),s=an(512,512),r=s.getContext("2d");n.fillStyle="#353941",n.fillRect(0,0,512,512),r.fillStyle="#808080",r.fillRect(0,0,512,512);for(let a=0;a<14e3;a++){const o=Math.random()*512,l=Math.random()*512,c=Math.random()>.85?3:2,h=40+Math.floor(Math.random()*44);n.fillStyle=`rgba(${h},${h+2},${h+5},0.34)`,n.fillRect(o,l,c,c);const d=95+Math.floor(Math.random()*75);r.fillStyle=`rgb(${d},${d},${d})`,r.fillRect(o,l,c,c)}n.strokeStyle="rgba(15, 17, 22, 0.78)",n.lineWidth=3,n.strokeRect(1.5,1.5,509,509),n.beginPath(),n.moveTo(256,0),n.lineTo(256,512),n.moveTo(0,256),n.lineTo(512,256),n.stroke(),r.strokeStyle="#222222",r.lineWidth=4,r.strokeRect(2,2,508,508),r.beginPath(),r.moveTo(256,0),r.lineTo(256,512),r.moveTo(0,256),r.lineTo(512,256),r.stroke(),n.strokeStyle="rgba(16, 18, 22, 0.52)",n.lineWidth=1.2,r.strokeStyle="#353535",r.lineWidth=1.5;for(let a=0;a<6;a++){let o=Math.random()*512,l=Math.random()*512;n.beginPath(),r.beginPath(),n.moveTo(o,l),r.moveTo(o,l);for(let c=0;c<9;c++)o+=(Math.random()-.5)*34,l+=(Math.random()-.5)*34,n.lineTo(o,l),r.lineTo(o,l);n.stroke(),r.stroke()}for(let a=0;a<8;a++){const o=Math.random()*512,l=Math.random()*512,c=24+Math.random()*56,h=n.createRadialGradient(o,l,3,o,l,c);h.addColorStop(0,"rgba(12,14,19,0.28)"),h.addColorStop(1,"rgba(12,14,19,0)"),n.fillStyle=h,n.fillRect(o-c,l-c,c*2,c*2)}return{map:An(t,i,e,!0),bumpMap:An(s,i,e,!1)}}function Na(i="#394b3b",e="#243025",t="SEC-04 // NATO"){const n=an(512,256),s=n.getContext("2d"),r=an(512,256),a=r.getContext("2d");s.fillStyle=i,s.fillRect(0,0,512,256),a.fillStyle="#808080",a.fillRect(0,0,512,256);for(let o=0;o<512;o+=22){const l=s.createLinearGradient(o,0,o+22,0);l.addColorStop(0,"rgba(0,0,0,0.34)"),l.addColorStop(.25,"rgba(255,255,255,0.12)"),l.addColorStop(.55,"rgba(0,0,0,0.04)"),l.addColorStop(.85,"rgba(0,0,0,0.28)"),l.addColorStop(1,"rgba(0,0,0,0.34)"),s.fillStyle=l,s.fillRect(o,0,22,256);const c=a.createLinearGradient(o,0,o+22,0);c.addColorStop(0,"#303030"),c.addColorStop(.3,"#e0e0e0"),c.addColorStop(.7,"#b0b0b0"),c.addColorStop(1,"#303030"),a.fillStyle=c,a.fillRect(o,0,22,256)}s.fillStyle=e,s.fillRect(0,0,512,20),s.fillRect(0,236,512,20),s.fillRect(0,0,14,256),s.fillRect(498,0,14,256),s.fillStyle="rgba(220,225,230,0.22)";for(let o=18;o<500;o+=28)s.fillRect(o,8,3,3),s.fillRect(o,244,3,3);s.fillStyle="rgba(242, 242, 228, 0.62)",s.font="bold 22px monospace",s.fillText(t,28,62),s.font="bold 13px monospace",s.fillStyle="rgba(235, 210, 110, 0.55)",s.fillText("MAX GROSS 30,480 KG  //  TACTICAL FREIGHT",28,86);for(let o=0;o<650;o++){const l=Math.random()*512,c=Math.random()*256;s.fillStyle=Math.random()>.45?"rgba(130,54,24,0.24)":"rgba(18,20,24,0.22)",s.fillRect(l,c,2+Math.random()*3,2+Math.random()*7)}return{map:An(n,1,1,!0),bumpMap:An(r,1,1,!1)}}function ig(){const i=an(256,256),e=i.getContext("2d"),t=an(256,256),n=t.getContext("2d");e.fillStyle="#6c5439",e.fillRect(0,0,256,256),n.fillStyle="#888888",n.fillRect(0,0,256,256);for(let s=0;s<1200;s++){const r=Math.random()*256;e.fillStyle=Math.random()>.5?"rgba(42,28,15,0.18)":"rgba(145,112,74,0.14)",e.fillRect(Math.random()*256,r,24+Math.random()*48,1.5)}e.strokeStyle="#382716",e.lineWidth=3,n.strokeStyle="#222222",n.lineWidth=4;for(let s=0;s<256;s+=36)e.beginPath(),e.moveTo(0,s),e.lineTo(256,s),e.stroke(),n.beginPath(),n.moveTo(0,s),n.lineTo(256,s),n.stroke();e.lineWidth=18,e.strokeStyle="#523e28",e.strokeRect(9,9,238,238),e.beginPath(),e.moveTo(18,18),e.lineTo(238,238),e.stroke(),n.lineWidth=18,n.strokeStyle="#d0d0d0",n.strokeRect(9,9,238,238),e.fillStyle="#2d323a";for(const[s,r]of[[0,0],[226,0],[0,226],[226,226]])e.fillRect(s,r,30,30);return e.fillStyle="rgba(250, 212, 76, 0.72)",e.font="bold 22px monospace",e.fillText("5.56 NATO",66,134),{map:An(i,1,1,!0),bumpMap:An(t,1,1,!1)}}function mc(i=4,e=1){const t=an(512,256),n=t.getContext("2d"),s=an(512,256),r=s.getContext("2d");n.fillStyle="#505660",n.fillRect(0,0,512,256),r.fillStyle="#808080",r.fillRect(0,0,512,256);for(let a=0;a<6500;a++){const o=56+Math.floor(Math.random()*44),l=Math.random()*512,c=Math.random()*256;n.fillStyle=`rgba(${o},${o+2},${o+6},0.34)`,n.fillRect(l,c,2,2),r.fillStyle=`rgb(${o+40},${o+40},${o+40})`,r.fillRect(l,c,2,2)}n.strokeStyle="rgba(18,22,28,0.72)",n.lineWidth=3,r.strokeStyle="#242424",r.lineWidth=4;for(let a=0;a<=512;a+=128)n.beginPath(),n.moveTo(a,0),n.lineTo(a,256),n.stroke(),r.beginPath(),r.moveTo(a,0),r.lineTo(a,256),r.stroke();n.fillStyle="rgba(16,18,24,0.65)";for(let a=32;a<512;a+=64)n.beginPath(),n.arc(a,54,4,0,Math.PI*2),n.arc(a,168,4,0,Math.PI*2),n.fill();for(let a=0;a<42;a++){const o=Math.random()*512,l=40+Math.random()*140,c=n.createLinearGradient(o,0,o,l);c.addColorStop(0,"rgba(18, 20, 26, 0.38)"),c.addColorStop(1,"rgba(18, 20, 26, 0)"),n.fillStyle=c,n.fillRect(o,0,5+Math.random()*8,l)}n.fillStyle="#d99b18",n.fillRect(0,224,512,16),n.fillStyle="#171a20";for(let a=-24;a<540;a+=34)n.beginPath(),n.moveTo(a,224),n.lineTo(a+17,224),n.lineTo(a+5,240),n.lineTo(a-12,240),n.closePath(),n.fill();return{map:An(t,i,e,!0),bumpMap:An(s,i,e,!1)}}function sg(){const i=an(256,128),e=i.getContext("2d");e.fillStyle="#7c7058",e.fillRect(0,0,256,128);for(let t=0;t<4;t++){const n=t*32,s=t%2*32;for(let r=-32;r<288;r+=64){const a=e.createLinearGradient(r+s,n,r+s,n+32);a.addColorStop(0,"#96886c"),a.addColorStop(.5,"#7b6e55"),a.addColorStop(1,"#4e4535"),e.fillStyle=a,e.fillRect(r+s+2,n+2,60,28),e.strokeStyle="rgba(32,26,18,0.65)",e.lineWidth=2,e.strokeRect(r+s+2,n+2,60,28)}}for(let t=0;t<1400;t++)e.fillStyle="rgba(35,30,20,0.16)",e.fillRect(Math.random()*256,Math.random()*128,2,1);return An(i,2,1,!0)}function rg(){const i=an(256,256),e=i.getContext("2d");e.fillStyle="#b31d1d",e.fillRect(0,0,256,256),e.fillStyle="#6e1414",e.fillRect(0,74,256,12),e.fillRect(0,170,256,12),e.fillStyle="rgba(255,255,255,0.14)",e.fillRect(0,72,256,3),e.fillRect(0,168,256,3),e.fillStyle="#facc15",e.fillRect(0,108,256,40),e.fillStyle="#111827",e.font="bold 22px monospace",e.fillText("FLAMMABLE",62,136);for(let t=0;t<360;t++)e.fillStyle="rgba(25,18,16,0.22)",e.fillRect(Math.random()*256,Math.random()*256,2,4);return An(i,1,1,!0)}function ag(){const i=an(1024,512),e=i.getContext("2d"),t=e.createLinearGradient(0,0,0,512);t.addColorStop(0,"#0a1020"),t.addColorStop(.28,"#16243d"),t.addColorStop(.46,"#2c3d59"),t.addColorStop(.54,"#6f554c"),t.addColorStop(.59,"#c47d4e"),t.addColorStop(.64,"#252a36"),t.addColorStop(1,"#10141c"),e.fillStyle=t,e.fillRect(0,0,1024,512);const n=e.createRadialGradient(260,290,8,260,290,170);n.addColorStop(0,"rgba(255, 224, 168, 0.85)"),n.addColorStop(.25,"rgba(245, 162, 92, 0.38)"),n.addColorStop(1,"rgba(245, 162, 92, 0)"),e.fillStyle=n,e.fillRect(80,110,360,340);for(let r=0;r<55;r++){const a=Math.random()*1024,o=115+Math.random()*165,l=40+Math.random()*110,c=7+Math.random()*18,h=e.createRadialGradient(a,o,4,a,o,l);h.addColorStop(0,o>220?"rgba(225,155,112,0.16)":"rgba(120,145,185,0.12)"),h.addColorStop(1,"rgba(0,0,0,0)"),e.fillStyle=h,e.save(),e.scale(1,c/l),e.beginPath(),e.arc(a,o*(l/c),l,0,Math.PI*2),e.fill(),e.restore()}e.fillStyle="#151a24",e.beginPath(),e.moveTo(0,320);for(let r=0;r<=1024;r+=24){const a=14+Math.sin(r*.025)*10+Math.cos(r*.07)*8+(r%96===0?14:0);e.lineTo(r,315-a)}e.lineTo(1024,512),e.lineTo(0,512),e.closePath(),e.fill();const s=new wi(i);return s.colorSpace=Ut,s}function og(){const i=an(64,64),e=i.getContext("2d");e.clearRect(0,0,64,64);const t=e.createRadialGradient(32,32,6,32,32,28);t.addColorStop(0,"rgba(18,18,22,0.95)"),t.addColorStop(.45,"rgba(38,38,42,0.65)"),t.addColorStop(1,"rgba(0,0,0,0)"),e.fillStyle=t,e.beginPath(),e.arc(32,32,28,0,Math.PI*2),e.fill(),e.strokeStyle="rgba(12,12,15,0.85)",e.lineWidth=1.4;for(let s=0;s<8;s++){const r=s/8*Math.PI*2+Math.random()*.35,a=14+Math.random()*14;e.beginPath(),e.moveTo(32,32),e.lineTo(32+Math.cos(r)*a,32+Math.sin(r)*a),e.stroke()}e.fillStyle="#060709",e.beginPath(),e.arc(32,32,7.5,0,Math.PI*2),e.fill();const n=new wi(i);return n.colorSpace=Ut,n}function lg(){const i=an(256,256),e=i.getContext("2d");e.clearRect(0,0,256,256),e.strokeStyle="rgba(235, 190, 56, 0.52)",e.lineWidth=10,e.beginPath(),e.arc(128,128,108,0,Math.PI*2),e.stroke(),e.setLineDash([16,12]),e.lineWidth=4,e.beginPath(),e.arc(128,128,86,0,Math.PI*2),e.stroke(),e.setLineDash([]),e.fillStyle="rgba(235, 190, 56, 0.48)",e.font="bold 96px sans-serif",e.textAlign="center",e.textBaseline="middle",e.fillText("H",128,134);const t=new wi(i);return t.colorSpace=Ut,t}const Dt=36,qr={compound:{id:"compound",name:"🌆 Dusk Compound",bg:1778483,fog:2041655,hemiSky:8957144,hemiGround:3353638,sunCol:16765606,sunInt:2.05,rimCol:7050184,floorTint:16777215,wallTint:16777215,dustCol:16766888,skyStops:["#0c1324","#1d2d4a","#4a435a","#d97b59","#3b2c32"]},desert:{id:"desert",name:"🏜️ Desert Outpost",bg:14465410,fog:14268811,hemiSky:16773332,hemiGround:9203014,sunCol:16770227,sunInt:2.25,rimCol:15119482,floorTint:15255958,wallTint:14926481,dustCol:16045466,skyStops:["#2e6fb8","#70b0e6","#d7d8c5","#f2cf94","#c99f67"]},arctic:{id:"arctic",name:"❄️ Arctic Hangar",bg:9089999,fog:10864862,hemiSky:15135999,hemiGround:6322316,sunCol:14479615,sunInt:1.9,rimCol:9356784,floorTint:14413567,wallTint:12769515,dustCol:15398655,skyStops:["#1a3552","#47759e","#8fb8d6","#d2e8f7","#7e9bb3"]}};function cg(i){const e=document.createElement("canvas");e.width=512,e.height=256;const t=e.getContext("2d"),n=t.createLinearGradient(0,0,0,256);n.addColorStop(0,i[0]),n.addColorStop(.32,i[1]),n.addColorStop(.56,i[2]),n.addColorStop(.74,i[3]),n.addColorStop(1,i[4]),t.fillStyle=n,t.fillRect(0,0,512,256);const s=t.createRadialGradient(340,118,4,340,118,62);s.addColorStop(0,"rgba(255,250,235,0.92)"),s.addColorStop(.35,"rgba(255,235,200,0.42)"),s.addColorStop(1,"rgba(255,220,180,0)"),t.fillStyle=s,t.fillRect(275,55,130,130),t.fillStyle="rgba(255,255,255,0.16)";for(let a=0;a<24;a++)t.beginPath(),t.ellipse(a*53%512,72+a*23%54,28+a%4*10,5+a%3*2,0,0,Math.PI*2),t.fill();const r=new wi(e);return r.colorSpace=Ut,r}function hg(i){const e=[],t=[],n=[];i.background=new He(1778483),i.fog=new Yo(2041655,.0118);const s=new wn(145,24,16),r=new qe({map:ag(),side:Yt,fog:!1,depthWrite:!1}),a=new ue(s,r);a.matrixAutoUpdate=!1,a.updateMatrix(),i.add(a);const o=new uu(8957144,3353638,.92);i.add(o);const l=new Gl(16765606,2.05);l.position.set(34,38,22),l.castShadow=!0,l.shadow.mapSize.set(1024,1024),l.shadow.camera.near=4,l.shadow.camera.far=120;const c=44;l.shadow.camera.left=-c,l.shadow.camera.right=c,l.shadow.camera.top=c,l.shadow.camera.bottom=-c,l.shadow.bias=-6e-4,l.shadow.autoUpdate=!1,l.shadow.needsUpdate=!0,i.add(l);const h=new Gl(7050184,.52);h.position.set(-28,20,-26),i.add(h);const d=ng(14,14),f=new Qe({map:d.map,bumpMap:d.bumpMap,bumpScale:.055,specular:3159618,shininess:18}),p=mc(8,1),g=new Qe({map:p.map,bumpMap:p.bumpMap,bumpScale:.06,specular:2501427,shininess:12}),_=mc(2,1),m=new Qe({map:_.map,bumpMap:_.bumpMap,bumpScale:.055,specular:2501427,shininess:12}),u=Na("#3d5440","#202e22","SEC-04 // NATO"),b=new Qe({map:u.map,bumpMap:u.bumpMap,bumpScale:.09,specular:5398869,shininess:32}),T=Na("#314860","#192634","UNIT-09 // OPS"),y=new Qe({map:T.map,bumpMap:T.bumpMap,bumpScale:.09,specular:5531773,shininess:34}),I=Na("#78362d","#451c16","HAZMAT // 77-B"),R=new Qe({map:I.map,bumpMap:I.bumpMap,bumpScale:.09,specular:6177341,shininess:22}),P=ig(),C=new Qe({map:P.map,bumpMap:P.bumpMap,bumpScale:.065,specular:2761756,shininess:10}),M=new bi({map:sg()}),v=new Qe({color:4542564,specular:7833753,shininess:46}),D=new Qe({color:2567738,specular:6451330,shininess:55}),V=new Qe({map:rg(),specular:8939110,shininess:48}),z=new ue(new jt(Dt*2,Dt*2),f);z.rotation.x=-Math.PI/2,z.receiveShadow=!0,z.matrixAutoUpdate=!1,z.updateMatrix(),z.userData.surface="concrete",i.add(z),t.push(z);const J=new ue(new jt(10.5,10.5),new qe({map:lg(),transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-1}));J.rotation.x=-Math.PI/2,J.position.y=.012,J.matrixAutoUpdate=!1,J.updateMatrix(),i.add(J);const X=(L,Ue,Te,Ce,Ee,nt,we,w="concrete",x=!0)=>{const O=new ue(new ct(L,Ue,Te),we);return O.position.set(Ce,Ee,nt),O.castShadow=!0,O.receiveShadow=!0,O.matrixAutoUpdate=!1,O.updateMatrix(),O.userData.surface=w,i.add(O),t.push(O),x&&e.push({minX:Ce-L/2,maxX:Ce+L/2,minY:Ee-Ue/2,maxY:Ee+Ue/2,minZ:nt-Te/2,maxZ:nt+Te/2,mesh:O}),O},j=6.5;X(Dt*2+2,j,1.5,0,j/2,-Dt,g),X(Dt*2+2,j,1.5,0,j/2,Dt,g),X(1.5,j,Dt*2+2,-Dt,j/2,0,g),X(1.5,j,Dt*2+2,Dt,j/2,0,g);const ie=[[-31,-31],[31,-31],[-31,31],[31,31]],$=new qe({color:16773320}),le=new ct(2.6,.85,1.2),U=new Zo(8.5,13.5,16,1,!0),Y=new qe({color:16770224,transparent:!0,opacity:.055,side:Pt,depthWrite:!1,blending:Gn});for(const[L,Ue]of ie){X(.85,12.5,.85,L,6.25,Ue,D,"metal",!0),X(2.2,.4,2.2,L,.2,Ue,v,"concrete",!1);const Te=new ue(le,$);Te.position.set(L,12.6,Ue),Te.lookAt(0,0,0),Te.matrixAutoUpdate=!1,Te.updateMatrix(),i.add(Te);const Ce=new ue(U,Y),Ee=L>0?-1:1,nt=Ue>0?-1:1;Ce.position.set(L+Ee*3.8,6.2,Ue+nt*3.8),Ce.rotation.z=Ee*.42,Ce.rotation.x=-nt*.42,Ce.matrixAutoUpdate=!1,Ce.updateMatrix(),i.add(Ce)}X(8.5,3.2,3,-14,1.6,-12,b,"metal"),X(3,3.2,8.5,16,1.6,-10,y,"metal"),X(8.5,3.2,3,12,1.6,14,R,"metal"),X(3,3.2,8.5,-18,1.6,12,y,"metal"),X(7,3.2,3,-4,1.6,-24,R,"metal"),X(7,3.2,3,6,1.6,25,b,"metal"),X(7.5,3.2,2.8,-14,4.8,-12,y,"metal"),X(6,1.45,.7,0,.725,-6.5,m),X(6,1.45,.7,0,.725,6.5,m),X(.7,1.45,5,-7.5,.725,0,m),X(.7,1.45,5,7.5,.725,0,m);for(const[L,Ue]of[[-7.5,-6.5],[7.5,-6.5],[-7.5,6.5],[7.5,6.5]])X(1.5,5,1.5,L,2.5,Ue,D,"metal");X(16.5,.45,.45,0,5,-6.5,D,"metal",!1),X(16.5,.45,.45,0,5,6.5,D,"metal",!1),X(4.2,1.15,.9,-15,.575,0,M,"concrete"),X(4.2,1.15,.9,15,.575,1.5,M,"concrete"),X(.9,1.15,4,0,.575,17.5,M,"concrete"),X(6.5,1.8,6.5,24,.9,4,m,"concrete"),X(2.4,.45,2.2,24,.225,8.2,D,"metal"),X(2.4,.9,2,24,.45,7.2,D,"metal"),X(2.4,1.35,1.6,24,.675,6.5,D,"metal"),X(.45,1.05,6.5,20.95,2.32,4,M,"concrete",!0);const q=[[-4,.8,14,1.6],[-2.2,.8,14.3,1.5],[-3.1,2.3,14.1,1.4],[10,.8,-19,1.6],[11.8,.8,-18.5,1.6],[-25,.8,-2,1.8],[-25,.8,.2,1.6],[22,.8,-20,1.7],[-22,.8,24,1.7],[3,.8,-15,1.5]];for(const[L,Ue,Te,Ce]of q)X(Ce,Ce,Ce,L,Ue,Te,C,"wood");const be=[[-8.5,-12],[11.5,-10],[8.2,11.5],[-12.5,9.5],[0,-18],[18,16],[-22,-16],[22,-12]],G=new Mn(.45,.45,1.25,14);for(const[L,Ue]of be){const Te=new ue(G,V);Te.position.set(L,.625,Ue),Te.castShadow=!1,Te.receiveShadow=!0,Te.matrixAutoUpdate=!1,Te.updateMatrix();const Ce={mesh:Te,hp:45,alive:!0,position:Te.position,collider:{minX:L-.5,maxX:L+.5,minY:0,maxY:1.3,minZ:Ue-.5,maxZ:Ue+.5,mesh:Te}};Te.userData={type:"barrel",barrel:Ce,surface:"metal"},i.add(Te),e.push(Ce.collider),t.push(Te),n.push(Ce)}const ne=160,ce=new Float32Array(ne*3);for(let L=0;L<ne;L++)ce[L*3]=(Math.random()-.5)*64,ce[L*3+1]=.5+Math.random()*11,ce[L*3+2]=(Math.random()-.5)*64;const de=new Bt;de.setAttribute("position",new rn(ce,3));const Le=new nh({color:16766888,size:.14,transparent:!0,opacity:.42,depthWrite:!1}),Ne=new cu(de,Le);i.add(Ne);const Xe=[new A(-28,0,-26),new A(0,0,-30),new A(28,0,-26),new A(30,0,0),new A(28,0,26),new A(0,0,30),new A(-28,0,26),new A(-30,0,0),new A(-18,0,-22),new A(18,0,22)],gt={compound:r.map};let Ye="compound";function bt(L){const Ue=qr[L]||qr.compound;return Ye=Ue.id,i.background.setHex(Ue.bg),i.fog.color.setHex(Ue.fog),o.color.setHex(Ue.hemiSky),o.groundColor.setHex(Ue.hemiGround),l.color.setHex(Ue.sunCol),l.intensity=Ue.sunInt,h.color.setHex(Ue.rimCol),f.color.setHex(Ue.floorTint),g.color.setHex(Ue.wallTint),m.color.setHex(Ue.wallTint),Le.color.setHex(Ue.dustCol),gt[Ue.id]||(gt[Ue.id]=cg(Ue.skyStops)),r.map=gt[Ue.id],r.needsUpdate=!0,Ue}return{sun:l,dustPoints:Ne,colliders:e,shootableMeshes:t,explosiveBarrels:n,spawnPoints:Xe,setMapTheme:bt,getMapId:()=>Ye}}const dg=[{id:"m4a1",name:"M4A1-S TACTICAL",shortName:"M4A1-S",auto:!0,damage:34,headshotMult:2.2,fireRateMs:95,magSize:30,maxReserve:180,reloadTime:1.65,pellets:1,hipSpread:.013,adsSpread:.0022,recoilPitch:.016,recoilYaw:.0075,adsFov:50,range:120,isSniper:!1,hipPos:new A(.23,-.22,-.42),adsPos:new A(0,-.142,-.31)},{id:"shotgun",name:"M870 BREACHER",shortName:"M870",auto:!1,damage:19,headshotMult:1.8,fireRateMs:720,magSize:8,maxReserve:48,reloadTime:2.1,pellets:8,hipSpread:.066,adsSpread:.04,recoilPitch:.066,recoilYaw:.018,adsFov:58,range:46,isSniper:!1,hipPos:new A(.25,-.235,-.45),adsPos:new A(0,-.158,-.35)},{id:"awp",name:"AWP PHANTOM",shortName:"AWP",auto:!1,damage:118,headshotMult:2.5,fireRateMs:1180,magSize:5,maxReserve:30,reloadTime:2.35,pellets:1,hipSpread:.044,adsSpread:3e-4,recoilPitch:.092,recoilYaw:.014,adsFov:19,range:180,isSniper:!0,hipPos:new A(.24,-.23,-.46),adsPos:new A(0,-.12,-.28)},{id:"glock",name:"GLOCK-19 TACTICAL",shortName:"GLOCK-19",auto:!1,damage:28,headshotMult:2.1,fireRateMs:170,magSize:15,maxReserve:120,reloadTime:1.25,pellets:1,hipSpread:.015,adsSpread:.0038,recoilPitch:.021,recoilYaw:.0085,adsFov:56,range:85,isSniper:!1,hipPos:new A(.2,-.21,-.36),adsPos:new A(0,-.142,-.29)}],dn={darkMetal:new Qe({color:2238514,specular:7768222,shininess:68}),gunmetal:new Qe({color:3884115,specular:10070975,shininess:82}),chromeSteel:new Qe({color:8095640,specular:14477042,shininess:110}),polymer:new Qe({color:1448480,specular:3423304,shininess:22}),oliveAccent:new Qe({color:4280895,specular:6057305,shininess:28}),glove:new bi({color:2237739}),gloveKnuckle:new Qe({color:3554116,specular:5594216,shininess:35}),sleeve:new bi({color:2962734}),opticGlass:new qe({color:1986152,transparent:!0,opacity:.34,side:Pt}),redDotGlow:new qe({color:16720452}),cyanGlow:new qe({color:61695}),laserMat:new Vr({color:2293606,transparent:!0,opacity:.32}),flashCore:new qe({color:16774084,transparent:!0,opacity:.96,side:Pt,blending:Gn,depthWrite:!1}),flashOuter:new qe({color:16747039,transparent:!0,opacity:.78,side:Pt,blending:Gn,depthWrite:!1})};function ug(){const i=new zt,e=new ue(new jt(.18,.18),dn.flashOuter),t=new ue(new jt(.18,.18),dn.flashOuter);t.rotation.z=Math.PI/4;const n=new ue(new jt(.09,.24),dn.flashCore);n.rotation.y=Math.PI/2,n.position.z=-.09;const s=new ue(new jt(.09,.24),dn.flashCore);return s.rotation.x=Math.PI/2,s.position.z=-.09,i.add(e,t,n,s),i.visible=!1,i}function xr(i,e,t){const{glove:n,gloveKnuckle:s,sleeve:r}=dn,a=(d,f,p,g,_,m,u,b=0,T=0,y=0)=>{const I=new ue(new ct(d,f,p),g);return I.position.set(_,m,u),I.rotation.set(b,T,y),i.add(I),I};a(.068,.075,.085,n,e.x,e.y,e.z,-.25,0,0),a(.072,.022,.052,s,e.x,e.y+.025,e.z-.015,-.25,0,0),a(.078,.078,.28,r,e.x+.04,e.y-.075,e.z+.17,-.42,.22,0);const o=new zt;o.position.set(t.x,t.y,t.z);const l=new ue(new ct(.072,.064,.092),n),c=new ue(new ct(.075,.02,.055),s);c.position.set(-.015,.02,-.01);const h=new ue(new ct(.082,.08,.34),r);return h.position.set(-.11,-.085,.18),h.rotation.set(-.34,-.45,.12),o.add(l,c,h),i.add(o),o}function fg(i){const e=new zt,{darkMetal:t,gunmetal:n,chromeSteel:s,polymer:r,oliveAccent:a,opticGlass:o,redDotGlow:l,cyanGlow:c}=dn,h=(u,b,T,y,I,R,P)=>{const C=new ue(new ct(u,b,T),y);return C.position.set(I,R,P),e.add(C),C},d=(u,b,T,y,I,R,P,C=Math.PI/2,M=12)=>{const v=new ue(new Mn(u,b,T,M),y);return v.position.set(I,R,P),v.rotation.x=C,e.add(v),v};let f=null,p=0,g=null;if(i==="m4a1"){h(.066,.086,.36,t,0,0,.01),h(.028,.014,.34,n,0,.048,-.02),h(.056,.064,.33,r,0,.008,-.32);for(let I=-.2;I>=-.44;I-=.06)h(.06,.014,.025,n,0,.008,I);d(.019,.019,.32,t,0,.014,-.62),d(.021,.021,.018,n,0,.014,-.52),d(.021,.021,.018,n,0,.014,-.72);const u=h(.042,.145,.068,r,0,-.105,-.085);u.rotation.x=.18,h(.042,.11,.05,r,0,-.09,.115).rotation.x=-.26,h(.05,.088,.25,r,0,-.008,.29),h(.024,.024,.085,a,.038,.024,-.36),h(.048,.012,.075,n,0,.056,-.02),h(.007,.044,.068,t,-.022,.078,-.02),h(.007,.044,.068,t,.022,.078,-.02),h(.048,.008,.068,t,0,.1,-.02);const b=new ue(new jt(.036,.036),o);b.position.set(0,.078,-.02),e.add(b),h(.0045,.0045,.0045,l,0,.078,-.02);const T=new Bt().setFromPoints([new A(.038,.024,-.41),new A(.01,.02,-16)]),y=new th(T,dn.laserMat);e.add(y),e.userData.laserLine=y,g=xr(e,{x:.005,y:-.09,z:.115},{x:-.02,y:-.032,z:-.32})}else if(i==="shotgun"){h(.07,.084,.34,t,0,0,.02);for(let b=0;b<4;b++)d(.009,.009,.048,new bi({color:12131356}),-.04,.004,-.06+b*.03,0,8);d(.02,.02,.62,n,0,.024,-.4),d(.017,.017,.48,t,0,-.016,-.35),f=h(.066,.056,.22,a,0,-.024,-.34),p=-.34,h(.052,.095,.29,a,0,-.035,.28).rotation.x=.12,h(.008,.014,.012,c,0,.05,-.68),g=xr(e,{x:.005,y:-.07,z:.17},{x:-.02,y:-.045,z:-.34})}else i==="awp"?(h(.072,.088,.48,a,0,-.005,.02),d(.015,.022,.68,t,0,.022,-.5),h(.038,.036,.085,n,0,.022,-.86),h(.05,.092,.095,r,0,-.082,-.04),h(.054,.09,.32,a,0,-.015,.35),d(.024,.022,.32,t,0,.09,-.07),d(.032,.026,.085,n,0,.09,-.24),d(.01,.01,.03,s,0,.118,-.06,0),f=h(.052,.018,.022,s,.055,.022,.06),p=.06,d(.007,.007,.24,t,-.038,-.045,-.36),d(.007,.007,.24,t,.038,-.045,-.36),g=xr(e,{x:.005,y:-.08,z:.14},{x:-.02,y:-.045,z:-.28})):(f=h(.05,.05,.24,t,0,.024,-.04),p=-.04,h(.046,.032,.22,r,0,-.016,-.03),h(.042,.12,.056,r,0,-.08,.052).rotation.x=-.24,d(.013,.013,.1,n,0,.022,-.2),h(.03,.028,.07,n,0,-.036,-.1),h(.007,.01,.007,c,0,.054,-.145),h(.006,.009,.006,c,-.014,.053,.06),h(.006,.009,.006,c,.014,.053,.06),g=xr(e,{x:.008,y:-.08,z:.05},{x:-.018,y:-.085,z:.03}));const _=ug(),m=i==="awp"?-.93:i==="shotgun"?-.74:i==="m4a1"?-.8:-.27;return _.position.set(0,.02,m),e.add(_),e.userData.flashGroup=_,e.userData.muzzleOffset=new A(0,.02,m),e.userData.movingPart=f,e.userData.movingRestZ=p,e.userData.leftHandRef=g,e}class pg{constructor(e){this.camera=e,this.root=new zt,this.camera.add(this.root),this.flashLight=new rh(16758861,0,9),this.flashLight.position.set(.18,-.12,-1.05),this.root.add(this.flashLight),this.weapons=dg.map(t=>{const n=fg(t.id);return n.visible=!1,this.root.add(n),{def:t,mesh:n,mag:t.magSize,reserve:t.maxReserve}}),this.currentIndex=0,this.isAds=!1,this.isReloading=!1,this.reloadProgress=0,this.lastFireTime=0,this.recoilZ=0,this.recoilRotX=0,this.mechCycle=0,this.flashTimer=0,this.bobPhase=0,this.breathPhase=0,this.swayX=0,this.swayY=0,this.strafeTilt=0,this.selectWeapon(0)}get current(){return this.weapons[this.currentIndex]}resetAll(){for(const e of this.weapons)e.mag=e.def.magSize,e.reserve=e.def.maxReserve;this.isReloading=!1,this.reloadProgress=0,this.isAds=!1,this.mechCycle=0,this.selectWeapon(0)}refillAmmo(){for(const e of this.weapons)e.reserve=Math.min(e.def.maxReserve+e.def.magSize,e.reserve+e.def.magSize*2)}selectWeapon(e){e<0||e>=this.weapons.length||(this.isReloading&&(this.isReloading=!1,this.reloadProgress=0),this.weapons.forEach((t,n)=>{t.mesh.visible=n===e}),this.currentIndex=e,this.recoilZ=.15,this.mechCycle=0)}addSway(e,t){this.swayX=yt.clamp(this.swayX-e*24e-5,-.034,.034),this.swayY=yt.clamp(this.swayY+t*24e-5,-.026,.026)}startReload(e){const t=this.current;return this.isReloading||t.mag>=t.def.magSize||t.reserve<=0?!1:(this.isReloading=!0,this.reloadProgress=0,this.isAds=!1,e?.(),!0)}triggerRecoil(){const e=this.current.def;this.recoilZ=Math.min(.15,this.recoilZ+(e.isSniper?.13:e.id==="shotgun"?.11:.052)),this.recoilRotX=Math.min(.28,this.recoilRotX+(e.isSniper?.22:.088)),this.mechCycle=1,this.flashTimer=.048;const{flashGroup:t}=this.current.mesh.userData;t.visible=!0,t.rotation.z=Math.random()*Math.PI*2;const n=e.isSniper?1.55:e.id==="shotgun"?1.45:e.id==="m4a1"?.95:.85;t.scale.setScalar(n*(.85+Math.random()*.3)),this.flashLight.intensity=e.id==="m4a1"?6.5:10}applySkin(e){e&&(dn.darkMetal.color.setHex(e.primary??2238514),dn.darkMetal.emissive.setHex(e.emissive??0),dn.gunmetal.color.setHex(e.accent??3884115),dn.oliveAccent.color.setHex(e.accent??4280895),dn.cyanGlow.color.setHex(e.accent??61695))}getMuzzleWorldPos(e=new A){const t=this.current;return e.copy(t.mesh.userData.muzzleOffset),t.mesh.localToWorld(e)}update(e,t,n,s,r=0){const a=this.current,o=a.def;if(this.isReloading&&(this.reloadProgress+=e/o.reloadTime,this.reloadProgress>=1)){const R=o.magSize-a.mag,P=Math.min(R,a.reserve);a.mag+=P,a.reserve-=P,this.isReloading=!1,this.reloadProgress=0,s?.()}if(this.flashTimer>0&&(this.flashTimer-=e,this.flashTimer<=0&&(a.mesh.userData.flashGroup.visible=!1,this.flashLight.intensity=0)),this.mechCycle>0){const R=o.id==="glock"?12:o.id==="shotgun"?2.6:1.7;this.mechCycle=Math.max(0,this.mechCycle-e*R);const P=a.mesh.userData.movingPart;if(P){const C=a.mesh.userData.movingRestZ,M=Math.sin(this.mechCycle*Math.PI),v=o.id==="glock"?.048:o.id==="shotgun"?.11:.08;P.position.z=C+M*v,o.id==="shotgun"&&a.mesh.userData.leftHandRef&&(a.mesh.userData.leftHandRef.position.z=-.34+M*v)}}a.mesh.userData.laserLine&&(a.mesh.userData.laserLine.visible=!this.isAds&&!this.isReloading),a.mesh.visible=!(this.isAds&&o.isSniper);const l=this.isAds?o.adsFov:n?81:74;Math.abs(this.camera.fov-l)>.06&&(this.camera.fov=yt.lerp(this.camera.fov,l,Math.min(1,e*14)),this.camera.updateProjectionMatrix()),this.breathPhase+=e*1.9;const c=Math.sin(this.breathPhase)*(this.isAds?8e-4:.0024),h=Math.cos(this.breathPhase*.5)*(this.isAds?6e-4:.0016),d=n?13.2:t?8.8:0,f=this.isAds?.002:n?.019:t?.0095:0;this.bobPhase+=e*d;const p=t?Math.cos(this.bobPhase*.5)*f:0,g=t?Math.abs(Math.sin(this.bobPhase))*f:0;this.swayX=yt.lerp(this.swayX,0,Math.min(1,e*10)),this.swayY=yt.lerp(this.swayY,0,Math.min(1,e*10)),this.recoilZ=yt.lerp(this.recoilZ,0,Math.min(1,e*14)),this.recoilRotX=yt.lerp(this.recoilRotX,0,Math.min(1,e*13)),this.strafeTilt=yt.lerp(this.strafeTilt,-r*(this.isAds?.02:.065),Math.min(1,e*9));const _=this.isAds?o.adsPos:o.hipPos,m=_.x+p+h+this.swayX,u=_.y-g+c+this.swayY-(this.isReloading?Math.sin(this.reloadProgress*Math.PI)*.17:0),b=_.z+this.recoilZ;a.mesh.position.x=yt.lerp(a.mesh.position.x,m,Math.min(1,e*16)),a.mesh.position.y=yt.lerp(a.mesh.position.y,u,Math.min(1,e*16)),a.mesh.position.z=yt.lerp(a.mesh.position.z,b,Math.min(1,e*18));const T=this.recoilRotX-(this.isReloading?Math.sin(this.reloadProgress*Math.PI)*.65:0),y=n&&!this.isAds?.36:0,I=(this.isReloading?.42:n&&!this.isAds?-.2:0)+this.strafeTilt;a.mesh.rotation.x=yt.lerp(a.mesh.rotation.x,T,Math.min(1,e*14)),a.mesh.rotation.y=yt.lerp(a.mesh.rotation.y,y,Math.min(1,e*12)),a.mesh.rotation.z=yt.lerp(a.mesh.rotation.z,I,Math.min(1,e*12))}}const Do={trooper:{name:"STRIKER TROOPER",hp:100,speed:4.1,damage:9,fireRate:.72,range:34,preferredDist:14,score:150,scale:1,armorColor:3489871,visorColor:16724821},breacher:{name:"SHADOW BREACHER",hp:85,speed:6.3,damage:13,fireRate:.52,range:22,preferredDist:5.5,score:200,scale:.96,armorColor:5188659,visorColor:16750848},marksman:{name:"GHOST MARKSMAN",hp:90,speed:3.5,damage:22,fireRate:1.55,range:56,preferredDist:28,score:260,scale:.98,armorColor:2505287,visorColor:61695},juggernaut:{name:"HEAVY JUGGERNAUT",hp:310,speed:2.7,damage:15,fireRate:.36,range:32,preferredDist:11,score:500,scale:1.24,armorColor:1974826,visorColor:16716083},zombie:{name:"VOXEL ZOMBIE",hp:95,speed:4.3,damage:14,fireRate:.9,range:2.5,preferredDist:1.4,score:140,scale:1,meleeOnly:!0,armorColor:2976335,visorColor:9819570},creeper:{name:"VOXEL CREEPER",hp:75,speed:5.1,damage:42,fireRate:1.2,range:2.8,preferredDist:1.2,score:240,scale:.95,meleeOnly:!0,exploder:!0,armorColor:4231532,visorColor:727568}},mg={pyro:16733986,hydro:46335,electro:11757311,cryo:8246268,anemo:3462041},Et={legUpper:new Mn(.11,.095,.44,8),legBoot:new ct(.18,.36,.26),pelvis:new ct(.5,.18,.28),torso:new ct(.56,.62,.3),vest:new ct(.52,.44,.36),pouch:new ct(.12,.15,.08),backpack:new ct(.38,.44,.18),shoulder:new wn(.13,8,6),arm:new Mn(.085,.075,.54,8),rifleBody:new ct(.07,.11,.68),rifleBarrel:new Mn(.018,.018,.36,6),muzzle:new Jr(.12,0),neck:new Mn(.085,.095,.12,8),helmet:new wn(.21,10,8),nvg:new ct(.12,.06,.09),visor:new ct(.28,.085,.08),hpBg:new jt(.95,.11),hpFill:new jt(.91,.075),blobShadow:new jr(.58,12),auraRing:new Jo(.42,.045,6,16)},rt={darkCloth:new bi({color:1777704}),boots:new Qe({color:1316636,specular:3817548,shininess:24}),vest:new Qe({color:2435635,specular:4542044,shininess:30}),gunMetal:new Qe({color:1909291,specular:7043986,shininess:60}),muzzle:new qe({color:16762967}),hpBg:new qe({color:593172,side:Pt}),hpFillRed:new qe({color:16724821,side:Pt}),hpFillBlue:new qe({color:58879,side:Pt}),hitFlash:new qe({color:16733542}),frozenMat:new Qe({color:8246268,emissive:1927830,specular:16777215,shininess:90}),allyArmor:new Qe({color:1788794,specular:7259903,shininess:42}),allyVisor:new qe({color:61695}),blobShadow:new qe({color:329482,transparent:!0,opacity:.46,depthWrite:!1}),armorByType:{},visorByType:{},auraByElem:{}};for(const[i,e]of Object.entries(Do))rt.armorByType[i]=new Qe({color:e.armorColor,specular:6056056,shininess:36}),rt.visorByType[i]=new qe({color:e.visorColor});for(const[i,e]of Object.entries(mg))rt.auraByElem[i]=new qe({color:e});const Un=new A,En=new A,yr=new A,Mr=new A,Ts=new A;let gg=1;class _g{constructor(e,t,n,s,r={}){const a=Do[e]||Do.trooper;this.uid=gg++,this.typeKey=e,this.def=a,this.team=r.team||"red",this.displayName=r.displayName||a.name,this.maxHp=Math.round(a.hp*(n?.hp||1)),this.hp=this.maxHp,this.speed=a.speed*(n?.speed||1),this.damage=Math.round(a.damage*(n?.damage||1)),this.fireCooldown=.65+Math.random()*.7,this.strafeDir=Math.random()>.5?1:-1,this.strafeTimer=1.5+Math.random()*2,this.walkPhase=Math.random()*Math.PI*2,this.losTimer=Math.random()*.16,this.cachedCanSee=!1,this.alive=!0,this.deathTimer=0,this.deathRoll=(Math.random()-.5)*.65,this.hitFlashTimer=0,this.flinchPitch=0,this.element=null,this.elementTimer=0,this.frozenTimer=0,this.blindTimer=0,this.armorShredTimer=0,this.botKills=0,this.root=new zt,this.root.position.copy(t),this.root.scale.setScalar(a.scale),s.add(this.root),this.baseArmorMat=this.team==="blue"?rt.allyArmor:rt.armorByType[e]||rt.armorByType.trooper;const o=this.team==="blue"?rt.allyVisor:rt.visorByType[e]||rt.visorByType.trooper;this.hitMeshes=[],this.armorMeshes=[];const l=(C,M,v=!1)=>(C.userData={type:"enemy",enemy:this,hitbox:M},this.hitMeshes.push(C),v&&this.armorMeshes.push(C),C);this.blobShadow=new ue(Et.blobShadow,rt.blobShadow),this.blobShadow.rotation.x=-Math.PI/2,this.blobShadow.position.y=.025,this.root.add(this.blobShadow),this.leftLeg=new zt,this.leftLeg.position.set(-.15,.78,0);const c=l(new ue(Et.legUpper,rt.darkCloth),"body");c.position.y=-.22;const h=l(new ue(Et.legBoot,rt.boots),"body");h.position.set(0,-.58,.03),this.leftLeg.add(c,h),this.root.add(this.leftLeg),this.rightLeg=new zt,this.rightLeg.position.set(.15,.78,0);const d=l(new ue(Et.legUpper,rt.darkCloth),"body");d.position.y=-.22;const f=l(new ue(Et.legBoot,rt.boots),"body");f.position.set(0,-.58,.03),this.rightLeg.add(d,f),this.root.add(this.rightLeg),this.upperBody=new zt,this.upperBody.position.set(0,.82,0),this.root.add(this.upperBody);const p=l(new ue(Et.pelvis,rt.vest),"body");p.position.y=.02,this.upperBody.add(p);const g=l(new ue(Et.torso,this.baseArmorMat),"body",!0);g.position.y=.36,this.upperBody.add(g);const _=new ue(Et.vest,rt.vest);if(_.position.set(0,.38,.02),this.upperBody.add(_),!a.meleeOnly){for(let M=-.15;M<=.16;M+=.15){const v=new ue(Et.pouch,rt.darkCloth);v.position.set(M,.3,.2),this.upperBody.add(v)}const C=new ue(Et.backpack,rt.vest);C.position.set(0,.38,-.22),this.upperBody.add(C)}const m=new ue(Et.shoulder,this.baseArmorMat);m.position.set(-.34,.56,0);const u=new ue(Et.shoulder,this.baseArmorMat);u.position.set(.34,.56,0),this.armorMeshes.push(m,u),this.upperBody.add(m,u);const b=l(new ue(Et.arm,this.baseArmorMat),"body",!0);b.position.set(-.32,.35,.14),b.rotation.set(a.meleeOnly?-1.4:-.68,0,-.24),this.upperBody.add(b);const T=l(new ue(Et.arm,this.baseArmorMat),"body",!0);if(T.position.set(.34,.35,.16),T.rotation.set(a.meleeOnly?-1.4:-.92,0,.12),this.upperBody.add(T),!a.meleeOnly){const C=new ue(Et.rifleBody,rt.gunMetal);C.position.set(.24,.36,.44);const M=new ue(Et.rifleBarrel,rt.gunMetal);M.rotation.x=Math.PI/2,M.position.set(.24,.38,.88),this.upperBody.add(C,M)}this.muzzleFlash=new ue(Et.muzzle,rt.muzzle),this.muzzleFlash.position.set(.24,.38,1.08),this.muzzleFlash.visible=!1,this.upperBody.add(this.muzzleFlash),this.muzzleTimer=0;const y=new ue(Et.neck,rt.darkCloth);y.position.set(0,.72,0),this.upperBody.add(y);const I=l(new ue(Et.helmet,this.baseArmorMat),"head",!0);if(I.position.set(0,.88,0),I.scale.set(1,1.06,1.08),this.upperBody.add(I),!a.meleeOnly){const C=new ue(Et.nvg,rt.gunMetal);C.position.set(0,1.03,.15),this.upperBody.add(C)}const R=l(new ue(Et.visor,o),"head");R.position.set(0,.88,.175),this.upperBody.add(R),this.auraRing=new ue(Et.auraRing,rt.auraByElem.pyro),this.auraRing.rotation.x=Math.PI/2,this.auraRing.position.set(0,2.02,0),this.auraRing.visible=!1,this.root.add(this.auraRing),this.hpBarGroup=new zt;const P=new ue(Et.hpBg,rt.hpBg);this.hpBarFill=new ue(Et.hpFill,this.team==="blue"?rt.hpFillBlue:rt.hpFillRed),this.hpBarFill.position.z=.005,this.hpBarGroup.add(P,this.hpBarFill),this.hpBarGroup.visible=this.team==="blue",this.hpBarGroup.position.set(0,2.24,0),this.root.add(this.hpBarGroup)}setElementalAura(e,t=7){this.element=e,this.elementTimer=e?t:0,e&&rt.auraByElem[e]?(this.auraRing.material=rt.auraByElem[e],this.auraRing.visible=!0):this.auraRing.visible=!1}freeze(e=3){this.frozenTimer=Math.max(this.frozenTimer,e);for(let t=0;t<this.armorMeshes.length;t++)this.armorMeshes[t].material=rt.frozenMat}blind(e=3.2){this.blindTimer=Math.max(this.blindTimer,e)}getMuzzleWorldPos(e){return e.set(.24,.38,1.08),this.upperBody.localToWorld(e)}takeDamage(e){if(!this.alive)return!1;const t=this.armorShredTimer>0?1.35:1;this.hp-=Math.round(e*t),this.hitFlashTimer=.08,this.flinchPitch=-.26;for(let s=0;s<this.armorMeshes.length;s++)this.armorMeshes[s].material=rt.hitFlash;this.hpBarGroup.visible=!0;const n=Math.max(0,this.hp/this.maxHp);if(this.hpBarFill.scale.x=Math.max(.001,n),this.hpBarFill.position.x=-(1-n)*.455,this.hp<=0){this.alive=!1,this.hpBarGroup.visible=!1,this.muzzleFlash.visible=!1,this.blobShadow.visible=!1,this.auraRing.visible=!1;for(let s=0;s<this.armorMeshes.length;s++)this.armorMeshes[s].material=this.baseArmorMat;return!0}return!1}_pickTarget(e,t,n){const s=this.root.position;let r=null,a=1/0;if(this.team!=="blue"&&t){const o=s.distanceToSquared(e);r={isPlayer:!0,unit:null,pos:e,distSq:o},a=o}if(n&&n.length>1)for(let o=0;o<n.length;o++){const l=n[o];if(!l.alive||l===this||!(this.team==="ffa"?!0:this.team==="blue"?l.team!=="blue":l.team==="blue"))continue;const h=s.distanceToSquared(l.root.position);h<a&&(a=h,r={isPlayer:!1,unit:l,pos:l.root.position,distSq:h})}return r}update(e,t,n,s,r,a,o={}){const{playerAlive:l=!0,allUnits:c=null,smokeZones:h=null,onCreeperExplode:d=null}=o;if(this.hitFlashTimer>0&&(this.hitFlashTimer-=e,this.hitFlashTimer<=0)){const b=this.frozenTimer>0?rt.frozenMat:this.baseArmorMat;for(let T=0;T<this.armorMeshes.length;T++)this.armorMeshes[T].material=b}if(this.muzzleTimer>0&&(this.muzzleTimer-=e,this.muzzleTimer<=0&&(this.muzzleFlash.visible=!1)),this.elementTimer>0&&(this.elementTimer-=e,this.auraRing.rotation.z+=e*3.5,this.elementTimer<=0&&(this.element=null,this.auraRing.visible=!1)),this.armorShredTimer>0&&(this.armorShredTimer-=e),!this.alive)return this.deathTimer+=e,this.root.rotation.x=yt.lerp(this.root.rotation.x,-Math.PI/2,Math.min(1,e*8.5)),this.root.rotation.z=yt.lerp(this.root.rotation.z,this.deathRoll,Math.min(1,e*6)),this.root.position.y=yt.lerp(this.root.position.y,.2,Math.min(1,e*7.5)),this.deathTimer<2.2;if(this.hpBarGroup.visible&&this.hpBarGroup.lookAt(n),this.frozenTimer>0){if(this.frozenTimer-=e,this.frozenTimer<=0)for(let b=0;b<this.armorMeshes.length;b++)this.armorMeshes[b].material=this.baseArmorMat;return!0}if(this.blindTimer>0)return this.blindTimer-=e,this.root.rotation.y+=e*2.4,!0;this.flinchPitch=yt.lerp(this.flinchPitch,0,Math.min(1,e*10)),this.upperBody.rotation.x=this.flinchPitch;const f=this._pickTarget(t,l,c);if(!f)return!0;const p=this.root.position;Un.set(f.pos.x-p.x,0,f.pos.z-p.z);const g=Un.length();if(g>.01&&Un.divideScalar(g),this.def.exploder&&g<2.35&&f.isPlayer&&d)return this.alive=!1,this.hpBarGroup.visible=!1,this.blobShadow.visible=!1,d(this),!1;let m=Math.atan2(Un.x,Un.z)-this.root.rotation.y;for(;m>Math.PI;)m-=Math.PI*2;for(;m<-Math.PI;)m+=Math.PI*2;if(this.root.rotation.y+=m*Math.min(1,e*7.5),this.strafeTimer-=e,this.strafeTimer<=0&&(this.strafeDir*=-1,this.strafeTimer=1.4+Math.random()*2.2),this.losTimer-=e,this.losTimer<=0)if(this.losTimer=.16,g<=this.def.range){Mr.set(p.x,p.y+1.65*this.def.scale,p.z),f.isPlayer?Ts.copy(n):Ts.set(f.pos.x,f.pos.y+1.6,f.pos.z);let b=!1;if(h&&h.length>0)for(let T=0;T<h.length;T++){const y=h[T],I=(Mr.x+Ts.x)*.5,R=(Mr.z+Ts.z)*.5;if(Math.hypot(I-y.x,R-y.z)<y.radius+1.2||Math.hypot(p.x-y.x,p.z-y.z)<y.radius){b=!0;break}}this.cachedCanSee=!b&&r(Mr,Ts)}else this.cachedCanSee=!1;const u=this.cachedCanSee;if(En.set(0,0,0),yr.set(-Un.z,0,Un.x),!u||g>this.def.preferredDist+2?(En.addScaledVector(Un,1),En.addScaledVector(yr,this.strafeDir*.35)):g<this.def.preferredDist-3&&!this.def.meleeOnly?(En.addScaledVector(Un,-.5),En.addScaledVector(yr,this.strafeDir*.85)):this.def.meleeOnly||En.addScaledVector(yr,this.strafeDir*.78),En.lengthSq()>.01){En.normalize();const b=this.speed*e,T=p.x+En.x*b,y=p.z+En.z*b;gc(T,p.z,.55,s)?this.strafeDir*=-1:p.x=T,gc(p.x,y,.55,s)||(p.z=y),this.walkPhase+=e*this.speed*2.4;const I=Math.sin(this.walkPhase)*.52;this.leftLeg.rotation.x=I,this.rightLeg.rotation.x=-I}return this.fireCooldown-=e,u&&this.fireCooldown<=0&&(this.fireCooldown=this.def.fireRate*(.85+Math.random()*.35),this.def.meleeOnly||(this.muzzleFlash.visible=!0,this.muzzleFlash.rotation.z=Math.random()*Math.PI,this.muzzleTimer=.06),this.flinchPitch=-.09,a(this,g,f)),!0}dispose(e){e.remove(this.root)}}function gc(i,e,t,n){if(Math.abs(i)>34.5||Math.abs(e)>34.5)return!0;for(let s=0;s<n.length;s++){const r=n[s];if(!(r.minY>1.8)&&i+t>r.minX&&i-t<r.maxX&&e+t>r.minZ&&e-t<r.maxZ)return!0}return!1}const tn=new A;class vg{constructor(e){this.scene=e,this.grenades=[],this.pickups=[],this.particleScale=1,this.shellGeo=new Mn(.008,.008,.034,6),this.shellMat=new Qe({color:14857294,specular:16773304,shininess:90}),this.sparkGeo=new ct(.055,.055,.055),this.particleMats={spark:new qe({color:16765562}),blood:new qe({color:12131372}),crit:new qe({color:16769090}),fire:new qe({color:16739098}),smoke:new qe({color:2895928,transparent:!0,opacity:.62,depthWrite:!1}),dust:new qe({color:9143933,transparent:!0,opacity:.55,depthWrite:!1})},this.decalGeo=new jt(.18,.18),this.decalMat=new qe({map:og(),transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-2}),this.grenadeBodyGeo=new wn(.11,10,8),this.grenadeBodyMat=new Qe({color:3820598,specular:6057560,shininess:35}),this.grenadeLedGeo=new wn(.035,6,6),this.grenadeLedMat=new qe({color:16720435}),this.pickupGeo=new ct(.55,.36,.42),this.pickupMats={medkit:new Qe({color:2278750,emissive:1006634,shininess:40}),armor:new Qe({color:3718648,emissive:937843,shininess:40}),ammo:new Qe({color:16436245,emissive:7034376,shininess:40})},this.tracerPool=[],this.tracerCursor=0;const t=new Vr({color:16770454,transparent:!0,opacity:.85}),n=new Vr({color:16734774,transparent:!0,opacity:.85});this.tracerMats={player:t,enemy:n};for(let s=0;s<28;s++){const r=new Float32Array(6),a=new Bt;a.setAttribute("position",new rn(r,3));const o=new th(a,t);o.visible=!1,o.frustumCulled=!1,e.add(o),this.tracerPool.push({line:o,geo:a,positions:r,active:!1,life:0})}this.particlePool=[],this.particleCursor=0;for(let s=0;s<96;s++){const r=new ue(this.sparkGeo,this.particleMats.spark);r.visible=!1,e.add(r),this.particlePool.push({mesh:r,vel:new A,gravity:15,active:!1,life:0,maxLife:.5,baseScale:1,grow:!1})}this.shellPool=[],this.shellCursor=0;for(let s=0;s<24;s++){const r=new ue(this.shellGeo,this.shellMat);r.visible=!1,e.add(r),this.shellPool.push({mesh:r,vel:new A,active:!1,life:0})}this.decalPool=[],this.decalCursor=0;for(let s=0;s<48;s++){const r=new ue(this.decalGeo,this.decalMat);r.visible=!1,e.add(r),this.decalPool.push(r)}this.explosionLight=new rh(16746530,0,26,1.4),this.explosionLight.position.set(0,-50,0),e.add(this.explosionLight),this.explosionLightTimer=0,this.explosionGeo=new wn(.6,12,10),this.ringGeo=new Vs(.55,.9,20),this.explosionPool=[],this.explosionCursor=0;for(let s=0;s<4;s++){const r=new qe({color:16739098,transparent:!0,opacity:.88,depthWrite:!1,blending:Gn}),a=new ue(this.explosionGeo,r);a.visible=!1,e.add(a);const o=new qe({color:16765578,transparent:!0,opacity:.72,side:Pt,depthWrite:!1,blending:Gn}),l=new ue(this.ringGeo,o);l.rotation.x=-Math.PI/2,l.visible=!1,e.add(l),this.explosionPool.push({sphere:a,mat:r,ring:l,ringMat:o,active:!1,life:0,maxLife:.5,maxScale:6.5})}}spawnTracer(e,t,n=!1){const s=this.tracerPool[this.tracerCursor];this.tracerCursor=(this.tracerCursor+1)%this.tracerPool.length;const r=s.positions;r[0]=e.x,r[1]=e.y,r[2]=e.z,r[3]=t.x,r[4]=t.y,r[5]=t.z,s.geo.attributes.position.needsUpdate=!0,s.line.material=n?this.tracerMats.enemy:this.tracerMats.player,s.line.visible=!0,s.active=!0,s.life=.068}setParticleScale(e){this.particleScale=Math.max(.25,Math.min(1,Number(e)||1))}spawnMuzzleSmoke(e,t){this.particleScale<.5||this.spawnParticle(e,this.particleMats.smoke,t.x*1.4+(Math.random()-.5)*.4,.7+Math.random()*.4,t.z*1.4+(Math.random()-.5)*.4,.34,1.6,-.8,!0)}spawnShellCasing(e,t,n,s){if(this.particleScale<.45)return;const r=this.shellPool[this.shellCursor];this.shellCursor=(this.shellCursor+1)%this.shellPool.length,r.mesh.position.copy(e),r.mesh.rotation.set(0,0,0),r.mesh.visible=!0,r.vel.set(0,0,0).addScaledVector(t,2.1+Math.random()*1).addScaledVector(n,1.35+Math.random()*.65).addScaledVector(s,-.35+Math.random()*.45),r.active=!0,r.life=1.2}spawnParticle(e,t,n,s,r,a,o=1,l=15,c=!1){const h=this.particlePool[this.particleCursor];this.particleCursor=(this.particleCursor+1)%this.particlePool.length,h.mesh.material=t,h.mesh.position.copy(e),h.mesh.scale.setScalar(o),h.mesh.visible=!0,h.vel.set(n,s,r),h.gravity=l,h.grow=c,h.life=a,h.maxLife=a,h.baseScale=o,h.active=!0}spawnImpact(e,t,n=!1,s=!1){const a=Math.max(2,Math.round((s?9:n?6:5)*this.particleScale)),o=s?this.particleMats.crit:n?this.particleMats.blood:this.particleMats.spark,l=t?t.x*2.6:0,c=t?t.y*2.6:0,h=t?t.z*2.6:0;for(let d=0;d<a;d++)this.spawnParticle(e,o,(Math.random()-.5)*5.8+l,Math.random()*3.8+.7+c,(Math.random()-.5)*5.8+h,.26+Math.random()*.22,s?1.25:.85);if(!n&&t){for(let f=0;f<2;f++)this.spawnParticle(e,this.particleMats.dust,l*.5+(Math.random()-.5)*1.4,.9+Math.random()*.8,h*.5+(Math.random()-.5)*1.4,.42,2.2,-1.2,!0);const d=this.decalPool[this.decalCursor];this.decalCursor=(this.decalCursor+1)%this.decalPool.length,d.position.copy(e).addScaledVector(t,.015),tn.copy(e).add(t),d.lookAt(tn),d.rotation.z=Math.random()*Math.PI*2,d.visible=!0}}spawnExplosion(e,t=8){const n=this.explosionPool[this.explosionCursor];this.explosionCursor=(this.explosionCursor+1)%this.explosionPool.length,n.sphere.position.copy(e),n.sphere.scale.setScalar(1),n.mat.opacity=.88,n.sphere.visible=!0,n.ring.position.set(e.x,.08,e.z),n.ring.scale.setScalar(1),n.ringMat.opacity=.78,n.ring.visible=!0,n.active=!0,n.life=.5,n.maxLife=.5,n.maxScale=t*.85,this.explosionLight.position.set(e.x,e.y+1.3,e.z),this.explosionLight.intensity=32,this.explosionLightTimer=.45;for(let s=0;s<20;s++){const r=s%3===0;this.spawnParticle(e,r?this.particleMats.smoke:s%2===0?this.particleMats.crit:this.particleMats.fire,(Math.random()-.5)*14,Math.random()*10+3,(Math.random()-.5)*14,.55+Math.random()*.42,r?4.2:1.7,r?-2.5:14,r)}}throwGrenade(e,t){const n=new zt,s=new ue(this.grenadeBodyGeo,this.grenadeBodyMat),r=new ue(this.grenadeLedGeo,this.grenadeLedMat);r.position.y=.11,n.add(s,r),n.position.copy(e),this.scene.add(n);const a=t.clone().multiplyScalar(19);a.y+=4.5,this.grenades.push({group:n,led:r,vel:a,fuse:2.2})}spawnPickup(e,t){const n=new ue(this.pickupGeo,this.pickupMats[e]||this.pickupMats.ammo);n.position.set(t.x,.55,t.z),this.scene.add(n),this.pickups.push({type:e,group:n,phase:Math.random()*Math.PI*2,life:35})}clearAll(){for(const e of this.tracerPool)e.active=!1,e.line.visible=!1;for(const e of this.particlePool)e.active=!1,e.mesh.visible=!1;for(const e of this.shellPool)e.active=!1,e.mesh.visible=!1;for(const e of this.decalPool)e.visible=!1;for(const e of this.explosionPool)e.active=!1,e.sphere.visible=!1,e.ring.visible=!1;this.explosionLight.intensity=0,this.explosionLightTimer=0;for(const e of this.grenades)this.scene.remove(e.group);this.grenades=[];for(const e of this.pickups)this.scene.remove(e.group);this.pickups=[]}update(e,t,n,s,r){for(let a=0;a<this.tracerPool.length;a++){const o=this.tracerPool[a];o.active&&(o.life-=e,o.life<=0&&(o.active=!1,o.line.visible=!1))}for(let a=0;a<this.particlePool.length;a++){const o=this.particlePool[a];if(!o.active)continue;if(o.life-=e,o.life<=0){o.active=!1,o.mesh.visible=!1;continue}o.vel.y-=o.gravity*e,o.mesh.position.addScaledVector(o.vel,e),o.gravity>0&&o.mesh.position.y<.05&&(o.mesh.position.y=.05,o.vel.y*=-.35,o.vel.x*=.7,o.vel.z*=.7);const l=o.life/o.maxLife,c=o.grow?o.baseScale*(1+(1-l)*1.4)*Math.min(1,l*2.5):Math.max(.05,l*o.baseScale);o.mesh.scale.setScalar(Math.max(.05,c))}for(let a=0;a<this.shellPool.length;a++){const o=this.shellPool[a];if(o.active){if(o.life-=e,o.life<=0){o.active=!1,o.mesh.visible=!1;continue}o.vel.y-=14*e,o.mesh.position.addScaledVector(o.vel,e),o.mesh.rotation.x+=12*e,o.mesh.rotation.y+=16*e,o.mesh.position.y<.03&&(o.mesh.position.y=.03,o.vel.y*=-.4,o.vel.x*=.6,o.vel.z*=.6)}}this.explosionLightTimer>0&&(this.explosionLightTimer-=e,this.explosionLight.intensity=Math.max(0,this.explosionLightTimer/.45*32));for(let a=0;a<this.explosionPool.length;a++){const o=this.explosionPool[a];if(!o.active)continue;if(o.life-=e,o.life<=0){o.active=!1,o.sphere.visible=!1,o.ring.visible=!1;continue}const l=1-o.life/o.maxLife;o.sphere.scale.setScalar(1+l*o.maxScale),o.mat.opacity=Math.max(0,(1-l)*.88),o.ring.scale.setScalar(1+l*o.maxScale*1.9),o.ringMat.opacity=Math.max(0,(1-l)*.72)}for(let a=this.grenades.length-1;a>=0;a--){const o=this.grenades[a];o.fuse-=e,o.led.visible=Math.floor(o.fuse*10)%2===0,o.vel.y-=20*e,tn.copy(o.group.position).addScaledVector(o.vel,e),tn.y<.14&&(tn.y=.14,o.vel.y*=-.45,o.vel.x*=.68,o.vel.z*=.68);for(let l=0;l<t.length;l++){const c=t[l];if(tn.x>c.minX-.14&&tn.x<c.maxX+.14&&tn.y>c.minY&&tn.y<c.maxY+.14&&tn.z>c.minZ-.14&&tn.z<c.maxZ+.14){o.vel.x*=-.5,o.vel.z*=-.5,tn.copy(o.group.position);break}}if(o.group.position.copy(tn),o.group.rotation.x+=e*7,o.group.rotation.z+=e*5,o.fuse<=0){const l=o.group.position.clone();this.scene.remove(o.group),this.grenades.splice(a,1),this.spawnExplosion(l,8.5),s(l,8.5,165)}}for(let a=this.pickups.length-1;a>=0;a--){const o=this.pickups[a];o.life-=e,o.phase+=e*2.8,o.group.rotation.y+=e*1.8,o.group.position.y=.48+Math.sin(o.phase)*.12;const l=o.group.position.x-n.x,c=o.group.position.z-n.z;if(l*l+c*c<2.2){this.scene.remove(o.group),this.pickups.splice(a,1),r(o.type);continue}o.life<=0&&(this.scene.remove(o.group),this.pickups.splice(a,1))}}}const _c="shadow_omniverse_accounts_v2",Fa="shadow_omniverse_session_v2",_i="battamizdill_cloud_token_v1",Uo="battamizdill_cloud_api_v1",uh="https://battamizdill.com";function Dr(){const i=localStorage.getItem(Uo);if(i&&/^https?:\/\//i.test(i.trim()))return i.trim().replace(/\/+$/,"");const e=window.location.hostname||"";return!e||e==="localhost"||e==="127.0.0.1"||window.location.protocol==="file:"?uh:window.location.origin.replace(/\/+$/,"")}function xg(i){const e=String(i||"").trim().replace(/\/+$/,"");!e||e===uh?localStorage.removeItem(Uo):localStorage.setItem(Uo,e)}async function Nn(i,{method:e="GET",body:t=null,token:n=null,timeoutMs:s=9e3}={}){const r=Dr(),a=new AbortController,o=setTimeout(()=>a.abort(),s),l={Accept:"application/json"};t&&(l["Content-Type"]="application/json");const c=n||localStorage.getItem(_i)||"";c&&(l.Authorization=`Bearer ${c}`);try{const h=await fetch(`${r}/api/game/${i}`,{method:e,headers:l,body:t?JSON.stringify(t):void 0,signal:a.signal}),d=await h.json().catch(()=>({ok:!1,error:`HTTP ${h.status}`}));if(!h.ok||d.ok===!1)throw new Error(d.error||`Backend error (${h.status})`);return d}catch(h){throw h.name==="AbortError"||h instanceof TypeError?new Error(`Internet connection required — cannot reach ${r}`):h}finally{clearTimeout(o)}}const vc=[{name:"IRON",minRp:0,color:"#9ca3af",icon:"🪨"},{name:"BRONZE",minRp:300,color:"#cd7f32",icon:"🥉"},{name:"SILVER",minRp:700,color:"#cbd5e1",icon:"🥈"},{name:"GOLD",minRp:1200,color:"#facc15",icon:"🥇"},{name:"PLATINUM",minRp:1900,color:"#38bdf8",icon:"💎"},{name:"DIAMOND",minRp:2800,color:"#a855f7",icon:"💠"},{name:"IMMORTAL",minRp:4e3,color:"#ff1e4b",icon:"🔥"},{name:"RADIANT",minRp:5500,color:"#fef08a",icon:"👑"}],Ur=[{id:"tactical",name:"Spec-Ops Matte",rarity:"Common",price:0,primary:2238256,accent:3884116,emissive:0,hex:"#475569"},{id:"cyberneon",name:"Cyber Neon Pulse",rarity:"Rare",price:450,primary:1054763,accent:58879,emissive:13124,hex:"#00e5ff"},{id:"crimson",name:"Crimson Reaver",rarity:"Rare",price:550,primary:2231316,accent:16719435,emissive:3802385,hex:"#ff1e4b"},{id:"frostbite",name:"Cryo Obsidian",rarity:"Epic",price:900,primary:991022,accent:8246268,emissive:799820,hex:"#7dd3fc"},{id:"dragonflame",name:"Elderflame Pyro",rarity:"Legendary",price:1400,primary:2822664,accent:16739105,emissive:5052420,hex:"#ff6b21"},{id:"celestial",name:"Celestial Sovereign",rarity:"5★ Mythic",price:2200,primary:2038061,accent:16436245,emissive:4140550,hex:"#facc15"}],Ds=[{id:"pyro",name:"PYRO",icon:"🔥",color:"#ff5722",hexNum:16733986,skill:"Blazing Nova",burst:"Solar Cataclysm",desc:"High burst damage · Melt (2x) & Vaporize (1.8x)"},{id:"hydro",name:"HYDRO",icon:"💧",color:"#00b4ff",hexNum:46335,skill:"Tidal Surge",burst:"Abyssal Monsoon",desc:"Healing pulse + Freeze & Vaporize enabler"},{id:"electro",name:"ELECTRO",icon:"⚡",color:"#b366ff",hexNum:11757311,skill:"Arc Lightning",burst:"Stormbreaker",desc:"Fast energy recharge · Overloaded explosions"},{id:"cryo",name:"CRYO",icon:"❄️",color:"#7dd3fc",hexNum:8246268,skill:"Frost Lance",burst:"Absolute Zero",desc:"Freezes enemies solid · Superconduct shred"},{id:"anemo",name:"ANEMO",icon:"🌪️",color:"#34d399",hexNum:3462041,skill:"Gale Vortex",burst:"Tempest Eye",desc:"High speed + Swirl spreads elemental AoE"}],Nr=[{id:"jett",name:"JETT-X",role:"Duelist",color:"#38bdf8",qName:"Flash Bang",eName:"Cloudburst Smoke",xName:"Bladestorm Overdrive"},{id:"phoenix",name:"PYRO-V",role:"Duelist",color:"#ff6b21",qName:"Curveball Flash",eName:"Blaze Smoke",xName:"Run It Back Overdrive"},{id:"omen",name:"PHANTOM",role:"Controller",color:"#a855f7",qName:"Paranoia Blind",eName:"Dark Cover Smoke",xName:"Shadow Overdrive"},{id:"sova",name:"RECON-7",role:"Initiator",color:"#22c55e",qName:"Shock Recon",eName:"Tactical Smoke",xName:"Hunter's Fury"}],fh=[{id:"m_kills_10",title:"First Blood Squad",desc:"Eliminate 10 hostiles across any mode",stat:"kills",target:10,rewardCredits:250,rewardPrimos:160},{id:"m_hs_5",title:"Precision Sharpshooter",desc:"Land 5 headshots",stat:"headshots",target:5,rewardCredits:300,rewardPrimos:160},{id:"m_react_5",title:"Elemental Archon",desc:"Trigger 5 Genshin Elemental Reactions",stat:"reactionsTriggered",target:5,rewardCredits:350,rewardPrimos:320},{id:"m_blocks_15",title:"Master Voxel Builder",desc:"Mine or place 15 Minecraft blocks",stat:"blocksTotal",target:15,rewardCredits:300,rewardPrimos:240},{id:"m_spike_1",title:"Radiant Tactician",desc:"Plant a Spike or win a Valorant round",stat:"spikesPlanted",target:1,rewardCredits:400,rewardPrimos:240},{id:"m_matches_3",title:"Omniverse Veteran",desc:"Complete 3 matches in any mode",stat:"matches",target:3,rewardCredits:450,rewardPrimos:320},{id:"m_kills_50",title:"Apex Predator",desc:"Reach 50 total career eliminations",stat:"kills",target:50,rewardCredits:800,rewardPrimos:480}],xc=[{id:"celestial",kind:"skin",name:"5★ Celestial Sovereign Skin",rarity:5,color:"#facc15"},{id:"dragonflame",kind:"skin",name:"5★ Elderflame Pyro Skin",rarity:5,color:"#ff6b21"},{id:"frostbite",kind:"skin",name:"4★ Cryo Obsidian Skin",rarity:4,color:"#7dd3fc"},{id:"crimson",kind:"skin",name:"4★ Crimson Reaver Skin",rarity:4,color:"#ff1e4b"},{id:"cyberneon",kind:"skin",name:"4★ Cyber Neon Skin",rarity:4,color:"#00e5ff"},{id:"title_archon",kind:"title",name:"4★ Title: Elemental Archon",rarity:4,color:"#c084fc"},{id:"title_radiant",kind:"title",name:"5★ Title: Radiant Overlord",rarity:5,color:"#fde047"},{id:"credits_350",kind:"credits",name:"3★ Tactical Supply (+350 Credits)",amount:350,rarity:3,color:"#38bdf8"},{id:"credits_600",kind:"credits",name:"4★ Vault Drop (+600 Credits)",amount:600,rarity:4,color:"#a855f7"},{id:"rp_150",kind:"rp",name:"3★ Rank Boost (+150 RP)",amount:150,rarity:3,color:"#4ade80"}];function Fr(i=0){let e=vc[0];for(const t of vc)i>=t.minRp&&(e=t);return e}function yg(i,e,t,n,s=!1){return{id:`usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,6)}`,username:i,email:e.toLowerCase(),passwordHash:t,salt:n,isGuest:s,verified:!s,title:s?"Recruit Guest":"Shadow Operative",avatarEmoji:s?"🎯":"⚡",createdAt:new Date().toISOString(),passwordUpdatedAt:new Date().toISOString(),level:1,xp:0,rankPoints:120,credits:600,primogems:480,wishPity:0,equippedSkin:"tactical",unlockedSkins:["tactical"],unlockedTitles:["Shadow Operative"],selectedElement:"pyro",selectedAgent:"jett",crosshair:{color:"#00f0ff",size:1,dot:!0},claimedMissions:[],stats:{kills:0,deaths:0,headshots:0,shotsFired:0,shotsHit:0,wins:0,matches:0,bestWave:0,blocksMined:0,blocksPlaced:0,reactionsTriggered:0,spikesPlanted:0},modeBest:{survival:0,valorant:0,genshin:0,tdm:0,ffa:0,minecraft:0},history:[]}}class Mg{constructor(){this.accounts=this._loadAccounts(),this.currentUserId=null,this.cloudUser=null,this.cloudLeaderboard=[],this.online=!1,this.pendingOtps=new Map,this.onOtpGenerated=null}_loadAccounts(){try{const e=JSON.parse(localStorage.getItem(_c)||"{}");return e&&typeof e=="object"?e:{}}catch{return{}}}_saveAccounts(){try{localStorage.setItem(_c,JSON.stringify(this.accounts))}catch{}}_hydrateFromCloud(e){this.cloudUser=e;const t=e.games?.["shadow-protocol"]||{},n=e.progression||{},s=yg(e.username,e.email,"","",!1),r={...s,...t,id:e.id,username:e.username,email:e.email,isGuest:!1,title:e.title||t.title||"Cloud Operative",avatarEmoji:e.avatarEmoji||"⚡",level:n.level||t.level||1,xp:n.xp??t.xp??0,xpToNext:n.xpToNext||250,rankPoints:n.rankPoints??t.rankPoints??120,battlePassTier:n.battlePassTier||1,battlePassXp:n.battlePassXp||0,credits:n.credits??t.credits??600,primogems:n.primogems??t.primogems??480,stats:{...s.stats,...t.stats||{}},modeBest:{...s.modeBest,...t.modeBest||{}},crosshair:{...s.crosshair,...t.crosshair||{}},unlockedSkins:Array.isArray(t.unlockedSkins)?t.unlockedSkins:["tactical"],unlockedTitles:Array.isArray(t.unlockedTitles)?t.unlockedTitles:["Cloud Operative"],claimedMissions:Array.isArray(t.claimedMissions)?t.claimedMissions:[],history:Array.isArray(t.history)?t.history:[]};return this.accounts[r.id]=r,this.currentUserId=r.id,this._saveAccounts(),r}async _pushCloudSync(e={}){const t=this.currentUser;if(!t||!localStorage.getItem(_i))return null;try{const n={level:t.level,xp:t.xp,rankPoints:t.rankPoints,credits:t.credits,primogems:t.primogems,wishPity:t.wishPity||0,equippedSkin:t.equippedSkin,unlockedSkins:t.unlockedSkins,unlockedTitles:t.unlockedTitles,selectedElement:t.selectedElement,selectedAgent:t.selectedAgent,crosshair:t.crosshair,claimedMissions:t.claimedMissions,stats:t.stats,modeBest:t.modeBest,history:t.history},s=await Nn("save",{method:"POST",body:{gameId:"shadow-protocol",gameData:n,progressionDelta:e}});return s.user&&this._hydrateFromCloud(s.user),s}catch{return null}}async checkOnlineAndRestoreSession(){const e=await Nn("health");this.online=!!e.ok;const t=localStorage.getItem(_i);if(t)try{const n=await Nn("profile",{token:t});if(n.user)return this._hydrateFromCloud(n.user),await this.fetchGlobalLeaderboard().catch(()=>{}),{online:!0,restored:!0,user:this.currentUser,storage:e.storage}}catch{localStorage.removeItem(_i)}return{online:!0,restored:!1,user:null,storage:e.storage}}async fetchGlobalLeaderboard(){const e=await Nn("leaderboard");return Array.isArray(e.leaderboard)&&(this.cloudLeaderboard=e.leaderboard),this.cloudLeaderboard}get currentUser(){return this.currentUserId&&this.accounts[this.currentUserId]||null}findByEmailOrUsername(e){const t=String(e||"").trim().toLowerCase();return Object.values(this.accounts).find(n=>n.email.toLowerCase()===t||n.username.toLowerCase()===t)}async requestOtp(e,t){const n=String(t||"").trim().toLowerCase();if(!n)throw new Error("Enter your email or username first.");const r=await Nn("otp",{method:"POST",body:{purpose:e==="changepass"?"reset":e,target:n}});return typeof this.onOtpGenerated=="function"&&this.onOtpGenerated({purpose:e,target:n,code:r.code,expiresAt:r.expiresAt}),{code:r.code,expiresAt:r.expiresAt}}async signUp({username:e,email:t,password:n,otpCode:s}){const r=await Nn("register",{method:"POST",body:{username:e,email:t,password:n,otpCode:s}});localStorage.setItem(_i,r.token),localStorage.setItem(Fa,r.user.id);const a=this._hydrateFromCloud(r.user);return this.fetchGlobalLeaderboard().catch(()=>{}),a}async login({identifier:e,password:t}){const n=await Nn("login",{method:"POST",body:{identifier:e,password:t}});localStorage.setItem(_i,n.token),localStorage.setItem(Fa,n.user.id);const s=this._hydrateFromCloud(n.user);return this.fetchGlobalLeaderboard().catch(()=>{}),s}async changePassword({newPassword:e,otpCode:t}){const n=this.currentUser;if(!n)throw new Error("Sign in first.");return await Nn("reset-password",{method:"POST",body:{identifier:n.email,otpCode:t,newPassword:e}}),!0}async resetPasswordWithOtp({identifier:e,otpCode:t,newPassword:n}){return await Nn("reset-password",{method:"POST",body:{identifier:e,otpCode:t,newPassword:n}}),!0}logout(){this.currentUserId=null,this.cloudUser=null,localStorage.removeItem(Fa),localStorage.removeItem(_i)}updatePreferences(e){const t=this.currentUser;t&&(e.title&&(t.title=String(e.title).slice(0,28)),e.avatarEmoji&&(t.avatarEmoji=String(e.avatarEmoji).slice(0,4)),e.selectedElement&&(t.selectedElement=e.selectedElement),e.selectedAgent&&(t.selectedAgent=e.selectedAgent),e.equippedSkin&&t.unlockedSkins.includes(e.equippedSkin)&&(t.equippedSkin=e.equippedSkin),e.crosshair&&(t.crosshair={...t.crosshair,...e.crosshair}),this._saveAccounts(),this._pushCloudSync({}))}buySkin(e){const t=this.currentUser;if(!t)throw new Error("Sign in first.");const n=Ur.find(s=>s.id===e);if(!n)throw new Error("Skin not found.");if(t.unlockedSkins.includes(e))return t.equippedSkin=e,this._saveAccounts(),this._pushCloudSync({}),{action:"equipped",skin:n};if(t.credits<n.price)throw new Error(`Need ${n.price} Credits (you have ${t.credits}).`);return t.credits-=n.price,t.unlockedSkins.push(e),t.equippedSkin=e,this._saveAccounts(),this._pushCloudSync({creditsDelta:-n.price}),{action:"purchased",skin:n}}rollGenshinWish(){const e=this.currentUser;if(!e)throw new Error("Sign in first.");const t=160;if(e.primogems<t)throw new Error(`Need ${t} Primogems per Wish (you have ${e.primogems}). Play Genshin Mode or claim Missions!`);e.primogems-=t,e.wishPity=(e.wishPity||0)+1;let n=3;e.wishPity>=10||Math.random()<.15?(n=5,e.wishPity=0):Math.random()<.45&&(n=4);const s=xc.filter(o=>o.rarity===n),r=s[Math.floor(Math.random()*s.length)]||xc[0];let a=0;if(r.kind==="skin")e.unlockedSkins.includes(r.id)?(a=r.rarity===5?500:250,e.credits+=a):e.unlockedSkins.push(r.id);else if(r.kind==="title"){const o=r.name.replace(/^[345]★ Title:\s*/i,"");e.unlockedTitles.includes(o)||e.unlockedTitles.push(o),e.title=o}else r.kind==="credits"?e.credits+=r.amount:r.kind==="rp"&&(e.rankPoints+=r.amount);return this._saveAccounts(),this._pushCloudSync({primosDelta:-t,creditsDelta:(r.kind==="credits"?r.amount:0)+a,rpDelta:r.kind==="rp"?r.amount:0,xpGain:40}),{drop:r,duplicateBonus:a,pity:e.wishPity}}getMissionProgress(e){const t=this.currentUser?.stats;return t?e.stat==="blocksTotal"?(t.blocksMined||0)+(t.blocksPlaced||0):t[e.stat]||0:0}claimMission(e){const t=this.currentUser;if(!t)throw new Error("Sign in first.");const n=fh.find(s=>s.id===e);if(!n)throw new Error("Mission not found.");if(t.claimedMissions.includes(e))throw new Error("Already claimed.");if(this.getMissionProgress(n)<n.target)throw new Error("Mission not completed yet.");return t.claimedMissions.push(e),t.credits+=n.rewardCredits,t.primogems+=n.rewardPrimos,this._saveAccounts(),this._pushCloudSync({creditsDelta:n.rewardCredits,primosDelta:n.rewardPrimos,xpGain:120}),n}recordMatchResult(e){const t=this.currentUser;if(!t)return null;const{mode:n="survival",won:s=!1,score:r=0,kills:a=0,deaths:o=0,headshots:l=0,shotsFired:c=0,shotsHit:h=0,wave:d=1,blocksMined:f=0,blocksPlaced:p=0,reactionsTriggered:g=0,spikesPlanted:_=0}=e;t.stats.kills+=a,t.stats.deaths+=o,t.stats.headshots+=l,t.stats.shotsFired+=c,t.stats.shotsHit+=h,t.stats.matches+=1,s&&(t.stats.wins+=1),d>t.stats.bestWave&&(t.stats.bestWave=d),t.stats.blocksMined+=f,t.stats.blocksPlaced+=p,t.stats.reactionsTriggered+=g,t.stats.spikesPlanted+=_,r>(t.modeBest[n]||0)&&(t.modeBest[n]=r);const m=Math.max(40,Math.round(r*.14+a*22+(s?200:40))),u=Math.max(35,Math.round(a*18+l*15+(s?180:30)+p*4)),b=Math.max(20,Math.round(g*20+a*8+(s?120:25)+(n==="genshin"?60:0))),T=s?110+a*5:Math.max(-25,a*4-o*8);for(t.xp+=m;t.xp>=t.level*250+200;)t.xp-=t.level*250+200,t.level+=1,t.credits+=150,t.primogems+=80;return t.credits+=u,t.primogems+=b,t.rankPoints=Math.max(0,(t.rankPoints||0)+T),t.history.unshift({mode:n,won:s,score:r,kills:a,deaths:o,headshots:l,xpGain:m,creditsGain:u,primosGain:b,rpGain:T,at:new Date().toISOString()}),t.history=t.history.slice(0,20),this._saveAccounts(),this._pushCloudSync({xpGain:m,creditsDelta:u,primosDelta:b,rpDelta:T,killsAdd:a,winsAdd:s?1:0,matchesAdd:1}).then(()=>this.fetchGlobalLeaderboard().catch(()=>{})),{xpGain:m,creditsGain:u,primosGain:b,rpGain:T,level:t.level,rank:Fr(t.rankPoints)}}getLeaderboard(){return this.cloudLeaderboard.length>0?this.cloudLeaderboard.slice(0,15).map(t=>({username:t.username,title:`BP Tier ${t.battlePassTier||1}/30`,level:t.level||1,rankPoints:t.rankPoints||0,kills:t.totalKills||0,bestScore:(t.totalWins||0)*1e3+(t.totalKills||0)*100,isMe:t.id===this.currentUserId})):Object.values(this.accounts).map(t=>({username:t.username,title:t.title,level:t.level,rankPoints:t.rankPoints||0,kills:t.stats?.kills||0,bestScore:Math.max(0,...Object.values(t.modeBest||{})),isMe:t.id===this.currentUserId})).sort((t,n)=>n.rankPoints-t.rankPoints).slice(0,12)}exportCurrentProfileJson(){const e=this.currentUser;if(!e)return null;const{passwordHash:t,salt:n,...s}=e;return JSON.stringify(s,null,2)}importProfileStatsJson(e){const t=this.currentUser;if(!t)throw new Error("Sign in first to import save data.");const n=JSON.parse(e);if(!n||typeof n!="object"||!n.stats)throw new Error("Invalid Shadow Protocol save file.");return t.level=Math.max(t.level,Number(n.level)||1),t.rankPoints=Math.max(t.rankPoints,Number(n.rankPoints)||0),t.credits=Math.max(t.credits,Number(n.credits)||0),t.primogems=Math.max(t.primogems,Number(n.primogems)||0),Array.isArray(n.unlockedSkins)&&(t.unlockedSkins=Array.from(new Set([...t.unlockedSkins,...n.unlockedSkins]))),t.stats={...t.stats,...n.stats},t.modeBest={...t.modeBest,...n.modeBest||{}},this._saveAccounts(),t}}const Sg=[{id:"survival",name:"TACTICAL WAVE",badge:"CLASSIC FPS",icon:"🎯",color:"#00e5ff",desc:"Survive escalating hostile waves of troopers, breachers, marksmen & juggernauts."},{id:"valorant",name:"VALORANT SPIKE",badge:"5v5 TACTICAL",icon:"⚡",color:"#ff4655",desc:"First to 5 rounds! Plant the Spike [F], Buy Armor/Credits [B], Flash [Q], Smoke [E] & Ult [X]."},{id:"genshin",name:"GENSHIN ELEMENTAL",badge:"ACTION RPG",icon:"✨",color:"#c084fc",desc:"Elemental Skills [E], Burst [Q], Wind Glider [Hold Space], Melt/Vaporize/Freeze Reactions & Primogem Chests!"},{id:"tdm",name:"TEAM DEATHMATCH",badge:"BLUE vs RED",icon:"🔵",color:"#38bdf8",desc:"5v5 with live Allied Blue AI teammates! First team to 30 eliminations wins."},{id:"ffa",name:"FREE-FOR-ALL",badge:"DEATHMATCH",icon:"💀",color:"#f97316",desc:"Every operator for themselves — AI rivals fight you AND each other! First to 20 kills wins."},{id:"minecraft",name:"MINECRAFT VOXEL",badge:"BUILD + MOBS",icon:"⛏️",color:"#4ade80",desc:"Mine [LMB] & Place 3D Voxel Blocks [RMB], detonate TNT, toggle Creative Fly [V], survive Night Creepers & Zombies!"}];function Eg(i,e,t){if(!i||!e||i===e)return null;const n=[i,e].sort().join("+");return n==="cryo+pyro"?{name:"🔥❄️ MELT!",mult:2,bonusDmg:Math.round(t*.9),color:"#ff7849",aoe:0,freeze:0}:n==="hydro+pyro"?{name:"🔥💧 VAPORIZE!",mult:1.8,bonusDmg:Math.round(t*.75),color:"#38bdf8",aoe:0,freeze:0}:n==="electro+pyro"?{name:"⚡🔥 OVERLOADED!",mult:1.45,bonusDmg:55,color:"#ff3b6b",aoe:6.5,freeze:0}:n==="cryo+hydro"?{name:"❄️💧 FROZEN!",mult:1.25,bonusDmg:25,color:"#7dd3fc",aoe:0,freeze:3.4}:n==="cryo+electro"?{name:"⚡❄️ SUPERCONDUCT!",mult:1.35,bonusDmg:45,color:"#c084fc",aoe:5.5,shred:6}:i==="anemo"||e==="anemo"?{name:"🌪️ SWIRL!",mult:1.35,bonusDmg:40,color:"#34d399",aoe:7.5,freeze:0}:n==="electro+hydro"?{name:"⚡💧 ELECTRO-CHARGED!",mult:1.4,bonusDmg:48,color:"#a855f7",aoe:4.5,freeze:0}:null}const bg=new wn(4.2,12,10),Tg=new Vs(.6,1.25,22),wg=new Jr(.45,0);class Ag{constructor(e){this.scene=e,this.mode="survival",this.element=Ds[0],this.agent=Nr[0],this.qCooldown=0,this.qMaxCd=10,this.eCooldown=0,this.eMaxCd=8,this.ultPoints=0,this.ultMax=5,this.overdriveTimer=0,this.isGliding=!1,this.valRound=1,this.valScoreBlue=0,this.valScoreRed=0,this.valCredits=900,this.spikePlanted=!1,this.spikeSite=null,this.spikeTimer=0,this.spikeMesh=null,this.tdmBlue=0,this.tdmRed=0,this.tdmTarget=30,this.ffaKills=0,this.ffaTarget=20,this.respawnTimer=0,this.modeGroup=new zt,this.scene.add(this.modeGroup),this.smokeZones=[],this.chests=[],this.novaRings=[],this.sitePads=[]}clearProps(){for(;this.modeGroup.children.length>0;)this.modeGroup.remove(this.modeGroup.children[0]);this.smokeZones.length=0,this.chests.length=0,this.novaRings.length=0,this.sitePads.length=0,this.spikeMesh=null}setupMode(e,t="pyro",n="jett"){this.clearProps(),this.mode=e||"survival",this.element=Ds.find(s=>s.id===t)||Ds[0],this.agent=Nr.find(s=>s.id===n)||Nr[0],this.qCooldown=0,this.eCooldown=0,this.overdriveTimer=0,this.isGliding=!1,this.respawnTimer=0,this.mode==="valorant"?(this.qMaxCd=11,this.eMaxCd=14,this.ultMax=5,this.ultPoints=1,this.valRound=1,this.valScoreBlue=0,this.valScoreRed=0,this.valCredits=900,this.spikePlanted=!1,this.spikeTimer=0,this._spawnValorantSites()):this.mode==="genshin"?(this.eMaxCd=5.5,this.qMaxCd=12,this.ultMax=100,this.ultPoints=40,this._spawnGenshinChests()):this.mode==="tdm"?(this.tdmBlue=0,this.tdmRed=0,this.tdmTarget=30):this.mode==="ffa"&&(this.ffaKills=0,this.ffaTarget=20)}_spawnValorantSites(){const e=[{label:"A",pos:new A(-19,.05,-18),color:16729685},{label:"B",pos:new A(19,.05,-18),color:58879}];for(const t of e){const n=new ue(new Vs(2.6,3.2,28),new qe({color:t.color,side:Pt,transparent:!0,opacity:.72}));n.rotation.x=-Math.PI/2,n.position.copy(t.pos),this.modeGroup.add(n);const s=new ue(new Mn(.18,.45,7,10,1,!0),new qe({color:t.color,transparent:!0,opacity:.18,side:Pt,blending:Gn,depthWrite:!1}));s.position.set(t.pos.x,3.5,t.pos.z),this.modeGroup.add(s),this.sitePads.push({label:t.label,pos:t.pos,radius:3.6,ring:n})}}_spawnGenshinChests(){const e=[new A(-16,.55,16),new A(16,.55,16),new A(-22,.55,-6),new A(22,.55,-6),new A(0,.55,-26)],t=new ct(.95,.65,.65),n=new Qe({color:16436245,emissive:6044672,specular:16774084,shininess:85});for(const s of e){const r=new ue(t,n);r.position.copy(s),this.modeGroup.add(r),this.chests.push({mesh:r,pos:s,collected:!1})}}spawnSmokeOrb(e,t){const n=e.clone().addScaledVector(t,9);n.y=Math.max(2.1,Math.min(4.2,n.y));const s=new ue(bg,new bi({color:7044243,transparent:!0,opacity:.78,depthWrite:!1}));s.position.copy(n),this.modeGroup.add(s),this.smokeZones.push({mesh:s,x:n.x,y:n.y,z:n.z,radius:4.2,life:11})}spawnNovaRing(e,t,n=12){const s=new ue(Tg,new qe({color:t,side:Pt,transparent:!0,opacity:.9,blending:Gn,depthWrite:!1}));s.rotation.x=-Math.PI/2,s.position.set(e.x,Math.max(.15,e.y),e.z),this.modeGroup.add(s),this.novaRings.push({mesh:s,life:.55,maxLife:.55,maxScale:n})}canPlantSpike(e){if(this.mode!=="valorant"||this.spikePlanted)return null;for(const t of this.sitePads)if(Math.hypot(e.x-t.pos.x,e.z-t.pos.z)<=t.radius)return t;return null}plantSpike(e){const t=this.canPlantSpike(e);if(!t)return null;this.spikePlanted=!0,this.spikeSite=t.label,this.spikeTimer=18;const n=new ue(wg,new Qe({color:16719435,emissive:11141154,shininess:90}));return n.position.set(e.x,.55,e.z),this.modeGroup.add(n),this.spikeMesh=n,this.spawnNovaRing(e,16719435,8),t.label}resetValorantRound(){this.spikePlanted=!1,this.spikeSite=null,this.spikeTimer=0,this.spikeMesh&&(this.modeGroup.remove(this.spikeMesh),this.spikeMesh=null);for(const e of this.smokeZones)this.modeGroup.remove(e.mesh);this.smokeZones.length=0}update(e,t,n,s){this.qCooldown>0&&(this.qCooldown=Math.max(0,this.qCooldown-e)),this.eCooldown>0&&(this.eCooldown=Math.max(0,this.eCooldown-e)),this.overdriveTimer>0&&(this.overdriveTimer=Math.max(0,this.overdriveTimer-e));for(let r=this.smokeZones.length-1;r>=0;r--){const a=this.smokeZones[r];a.life-=e,a.life<2&&(a.mesh.material.opacity=Math.max(0,a.life/2*.78)),a.life<=0&&(this.modeGroup.remove(a.mesh),a.mesh.material.dispose(),this.smokeZones.splice(r,1))}for(let r=this.novaRings.length-1;r>=0;r--){const a=this.novaRings[r];a.life-=e;const o=1-a.life/a.maxLife,l=1+o*a.maxScale;a.mesh.scale.set(l,l,1),a.mesh.material.opacity=Math.max(0,(1-o)*.9),a.life<=0&&(this.modeGroup.remove(a.mesh),a.mesh.material.dispose(),this.novaRings.splice(r,1))}if(this.mode==="valorant"&&this.spikePlanted){if(this.spikeTimer-=e,this.spikeMesh){this.spikeMesh.rotation.y+=e*(this.spikeTimer<5?9:3.5);const r=1+Math.sin(performance.now()*(this.spikeTimer<5?.025:.01))*.16;this.spikeMesh.scale.setScalar(r)}if(this.spikeTimer<=0){this.spikePlanted=!1;const r=this.spikeMesh?this.spikeMesh.position.clone():t.clone();this.spawnNovaRing(r,16719435,26),n&&n(r)}}if(this.mode==="genshin")for(const r of this.chests)r.collected||(r.mesh.rotation.y+=e*1.4,r.mesh.position.y=.55+Math.sin(performance.now()*.003+r.pos.x)*.12,Math.hypot(t.x-r.pos.x,t.z-r.pos.z)<2&&(r.collected=!0,r.mesh.visible=!1,this.spawnNovaRing(r.pos,16436245,7),s&&s(r.pos)))}}const Ji=[{id:"grass",key:"5",name:"Grass Block",color:5023308,topColor:6211934,icon:"🟩",startQty:32},{id:"stone",key:"6",name:"Cobblestone",color:8028812,topColor:9147552,icon:"🪨",startQty:48},{id:"wood",key:"7",name:"Oak Planks",color:10252100,topColor:11567186,icon:"🪵",startQty:40},{id:"brick",key:"8",name:"Red Bricks",color:10369843,topColor:11814975,icon:"🧱",startQty:32},{id:"tnt",key:"9",name:"Explosive TNT",color:14231078,topColor:16053493,icon:"🧨",startQty:12,explosive:!0},{id:"glow",key:"0",name:"Glowstone",color:16765286,topColor:16774064,icon:"💡",startQty:16,emissive:12092939}];function Rg(i,e,t="noise"){const n=document.createElement("canvas");n.width=64,n.height=64;const s=n.getContext("2d"),r=o=>`#${o.toString(16).padStart(6,"0")}`;s.fillStyle=r(i),s.fillRect(0,0,64,64);for(let o=0;o<64;o+=8)for(let l=0;l<64;l+=8){const c=Math.sin(l*12.9898+o*78.233)*43758.5453%1,h=c>.3?"rgba(255,255,255,0.09)":c<-.3?"rgba(0,0,0,0.12)":null;h&&(s.fillStyle=h,s.fillRect(l,o,8,8))}if(t==="grass"){s.fillStyle=r(e),s.fillRect(0,0,64,18),s.fillStyle="#6b4829",s.fillRect(0,18,64,46);for(let o=0;o<64;o+=8)s.fillStyle=r(e),s.fillRect(o,16,8,o%16===0?10:6)}else if(t==="brick"){s.fillStyle="rgba(230,220,210,0.35)";for(let o=0;o<64;o+=16)s.fillRect(0,o,64,2);for(let o=0;o<4;o++){const l=o%2*16;for(let c=l;c<64;c+=32)s.fillRect(c,o*16,2,16)}}else if(t==="tnt")s.fillStyle="#f8fafc",s.fillRect(0,20,64,24),s.fillStyle="#111827",s.font="bold 18px monospace",s.textAlign="center",s.fillText("TNT",32,38);else if(t==="wood"){s.fillStyle="rgba(0,0,0,0.16)";for(let o=16;o<64;o+=16)s.fillRect(0,o,64,2)}else t==="glow"&&(s.fillStyle="rgba(255,255,220,0.5)",s.fillRect(8,8,20,20),s.fillRect(36,32,18,22));s.strokeStyle="rgba(0,0,0,0.22)",s.lineWidth=2,s.strokeRect(1,1,62,62);const a=new wi(n);return a.magFilter=fn,a.minFilter=Rs,a.colorSpace=Ut,a}const Cg=new ct(1,1,1),yc=new A,Sr=new A;class Pg{constructor(e,t,n){this.scene=e,this.arenaColliders=t,this.shootableMeshes=n,this.active=!1,this.creativeFly=!1,this.selectedIndex=0,this.inventory={},this.blocks=new Map,this.group=new zt,this.scene.add(this.group),this.materials={};for(const s of Ji){const r=Rg(s.color,s.topColor,s.id);this.materials[s.id]=new Qe({map:r,emissive:s.emissive||0,shininess:s.id==="glow"?70:12})}this.previewBox=new ue(new ct(1.03,1.03,1.03),new qe({color:61695,wireframe:!0,transparent:!0,opacity:.72})),this.previewBox.visible=!1,this.scene.add(this.previewBox),this.lastPlacementTarget=null}get selectedBlock(){return Ji[this.selectedIndex]||Ji[0]}selectBlock(e){e>=0&&e<Ji.length&&(this.selectedIndex=e)}clearAll(){for(const e of this.blocks.values()){this.group.remove(e.mesh);const t=this.arenaColliders.indexOf(e.collider);t>=0&&this.arenaColliders.splice(t,1);const n=this.shootableMeshes.indexOf(e.mesh);n>=0&&this.shootableMeshes.splice(n,1)}this.blocks.clear(),this.previewBox.visible=!1,this.lastPlacementTarget=null}startMinecraftMode(){this.clearAll(),this.active=!0,this.creativeFly=!1,this.selectedIndex=0,this.inventory={};for(const e of Ji)this.inventory[e.id]=e.startQty;for(let e=-4;e<=4;e++)this.placeBlockAt(e,0,-6,"stone",!0),Math.abs(e)>=2&&this.placeBlockAt(e,1,-6,"wood",!0);for(let e=-6;e<=-2;e++)this.placeBlockAt(-4,0,e,"stone",!0),this.placeBlockAt(4,0,e,"stone",!0),this.placeBlockAt(-4,1,e,"brick",!0),this.placeBlockAt(4,1,e,"brick",!0);this.placeBlockAt(-4,2,-6,"glow",!0),this.placeBlockAt(4,2,-6,"glow",!0),this.placeBlockAt(-2,0,-3,"wood",!0),this.placeBlockAt(-2,1,-4,"wood",!0),this.placeBlockAt(2,0,-3,"grass",!0),this.placeBlockAt(0,0,-10,"tnt",!0),this.placeBlockAt(1,0,-10,"tnt",!0),this.placeBlockAt(0,1,-10,"tnt",!0)}stopMinecraftMode(){this.active=!1,this.creativeFly=!1,this.clearAll()}placeBlockAt(e,t,n,s,r=!1){const a=Math.round(e),o=Math.max(0,Math.min(18,Math.round(t))),l=Math.round(n);if(Math.abs(a)>33||Math.abs(l)>33)return!1;const c=`${a},${o},${l}`;if(this.blocks.has(c))return!1;if(!r&&!this.creativeFly){if((this.inventory[s]||0)<=0)return!1;this.inventory[s]--}const h=new ue(Cg,this.materials[s]||this.materials.stone);h.position.set(a,o+.5,l),h.matrixAutoUpdate=!1,h.updateMatrix(),h.userData={type:"voxel",voxelKey:c,typeId:s},this.group.add(h);const d={minX:a-.5,maxX:a+.5,minY:o,maxY:o+1,minZ:l-.5,maxZ:l+.5,mesh:h};return this.arenaColliders.push(d),this.shootableMeshes.push(h),this.blocks.set(c,{mesh:h,collider:d,typeId:s,x:a,y:o,z:l}),!0}breakBlockByKey(e,t=!0){const n=this.blocks.get(e);if(!n)return null;this.group.remove(n.mesh);const s=this.arenaColliders.indexOf(n.collider);s>=0&&this.arenaColliders.splice(s,1);const r=this.shootableMeshes.indexOf(n.mesh);return r>=0&&this.shootableMeshes.splice(r,1),this.blocks.delete(e),t&&n.typeId&&(this.inventory[n.typeId]=(this.inventory[n.typeId]||0)+1),n}destroyBlocksInRadius(e,t){const n=[];for(const[s,r]of this.blocks)Math.hypot(r.x-e.x,r.y+.5-e.y,r.z-e.z)<=t&&n.push({key:s,entry:r});for(const s of n)this.breakBlockByKey(s.key,!1);return n}updatePreview(e,t,n){if(!this.active){this.previewBox.visible=!1,this.lastPlacementTarget=null;return}yc.set(0,0,-1).applyQuaternion(e.quaternion),t.set(e.position,yc),t.far=8.5;const s=t.intersectObjects(this.shootableMeshes,!1);if(s.length>0&&s[0].face){const r=s[0];Sr.copy(r.face.normal).transformDirection(r.object.matrixWorld);const a=Math.round(r.point.x+Sr.x*.5),o=Math.max(0,Math.floor(r.point.y+Sr.y*.5)),l=Math.round(r.point.z+Sr.z*.5);if(!(Math.abs(a-n.x)<.85&&Math.abs(l-n.z)<.85&&o>=Math.floor(n.y)&&o<=Math.floor(n.y+1.8))&&Math.abs(a)<=33&&Math.abs(l)<=33){this.previewBox.position.set(a,o+.5,l),this.previewBox.visible=!0,this.lastPlacementTarget={x:a,y:o,z:l};return}}this.previewBox.visible=!1,this.lastPlacementTarget=null}}function Lg(i,e){const{onModeSelected:t,onSkinEquipped:n,onCrosshairChanged:s,onDeploy:r,onMultiplayerAction:a,hwInfo:o,defaultMpUrl:l}=e;let c="survival",h="single",d=null;const f=document.getElementById("hw-detect-pill");if(f&&o){const U=o.ramGb?`${o.ramGb}GB RAM`:"RAM Auto";f.textContent=`⚡ ${o.gpuName} (${o.gpuTier.toUpperCase()}) · ${o.cpuCores} Cores · ${U}`}const p=document.getElementById("mp-lobby-box"),g=document.getElementById("mp-server-url"),_=document.getElementById("mp-status-msg"),m=document.getElementById("btn-deploy");g&&l&&(g.value=l);function u(U,Y=""){_&&(_.textContent=U,_.className=`mp-status-msg ${Y}`)}document.querySelectorAll(".ptype-btn").forEach(U=>{U.addEventListener("click",()=>{h=U.dataset.ptype,document.querySelectorAll(".ptype-btn").forEach(Y=>Y.classList.toggle("active",Y===U)),p?.classList.toggle("hidden",h!=="multi"),m&&(m.textContent=h==="multi"?"🌐 CREATE MULTIPLAYER ROOM & DEPLOY":"⚡ DEPLOY SINGLE PLAYER")})}),document.getElementById("btn-mp-create")?.addEventListener("click",async()=>{try{u("Connecting to Multiplayer Server...",""),await a?.({op:"create",url:g?.value.trim(),mode:c,fillBots:!!document.getElementById("mp-fill-bots")?.checked}),u("Connected! Launching room...","ok")}catch(U){u(U.message,"err")}}),document.getElementById("btn-mp-join")?.addEventListener("click",async()=>{try{const U=String(document.getElementById("mp-room-code")?.value||"").trim().toUpperCase();if(!U)throw new Error("Enter a 6-character Room Code first.");u(`Joining room ${U}...`,""),await a?.({op:"join",url:g?.value.trim(),code:U}),u(`Joined room ${U}!`,"ok")}catch(U){u(U.message,"err")}});const b=document.getElementById("auth-overlay"),T=document.getElementById("menu-overlay"),y=document.getElementById("otp-toast"),I=document.getElementById("otp-toast-msg"),R=document.getElementById("otp-toast-code"),P=document.getElementById("otp-toast-timer");i.onOtpGenerated=({purpose:U,target:Y,code:q,expiresAt:be})=>{I.textContent=`OTP for ${U.toUpperCase()} (${Y})`,R.textContent=q,y.classList.add("show"),d&&clearInterval(d);const G=()=>{const ne=Math.max(0,Math.ceil((be-Date.now())/1e3));P.textContent=`${ne}s`,ne<=0&&(clearInterval(d),y.classList.remove("show"))};G(),d=setInterval(G,1e3)},document.getElementById("otp-toast-copy")?.addEventListener("click",()=>{const U=R.textContent;navigator.clipboard?.writeText(U).catch(()=>{});const Y=document.getElementById("otp-toast-copy");Y.textContent="Copied!",setTimeout(()=>Y.textContent="Copy",1500)}),document.getElementById("otp-toast-close")?.addEventListener("click",()=>{y.classList.remove("show")});function C(U,Y=!0){const q=document.getElementById("auth-msg");q&&(q.textContent=U,q.className=`auth-msg ${Y?"err":"ok"}`,q.style.display=U?"block":"none")}document.querySelectorAll(".auth-tab-btn").forEach(U=>{U.addEventListener("click",()=>{const Y=U.dataset.authtab;document.querySelectorAll(".auth-tab-btn").forEach(q=>q.classList.toggle("active",q===U)),document.querySelectorAll(".auth-pane").forEach(q=>q.classList.toggle("active",q.id===`auth-pane-${Y}`)),C("")})}),document.getElementById("btn-auth-login")?.addEventListener("click",async()=>{try{const U=document.getElementById("login-id").value,Y=document.getElementById("login-pass").value;await i.login({identifier:U,password:Y}),C(""),le()}catch(U){C(U.message,!0)}}),document.getElementById("btn-signup-otp")?.addEventListener("click",async()=>{try{const U=document.getElementById("signup-email").value.trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(U))throw new Error("Enter a valid email first.");C("Requesting 6-digit OTP from cloud backend...",!1),await i.requestOtp("signup",U),C("6-digit OTP sent! Check the OTP Inbox banner at top-right.",!1)}catch(U){C(U.message,!0)}}),document.getElementById("btn-auth-signup")?.addEventListener("click",async()=>{try{const U=document.getElementById("signup-user").value,Y=document.getElementById("signup-email").value,q=document.getElementById("signup-pass").value,be=document.getElementById("signup-otp").value;C("Creating cloud account on website backend...",!1),await i.signUp({username:U,email:Y,password:q,otpCode:be}),C(""),le()}catch(U){C(U.message,!0)}}),document.getElementById("btn-reset-otp")?.addEventListener("click",async()=>{try{const U=document.getElementById("reset-id").value.trim();C("Requesting Reset OTP from cloud backend...",!1),await i.requestOtp("reset",U),C("Reset OTP generated! Check the OTP Inbox banner.",!1)}catch(U){C(U.message,!0)}}),document.getElementById("btn-auth-reset")?.addEventListener("click",async()=>{try{const U=document.getElementById("reset-id").value,Y=document.getElementById("reset-otp").value,q=document.getElementById("reset-newpass").value;await i.resetPasswordWithOtp({identifier:U,otpCode:Y,newPassword:q}),C("Password updated on cloud backend! You can now log in.",!1),document.querySelector('.auth-tab-btn[data-authtab="login"]')?.click()}catch(U){C(U.message,!0)}});const M=document.getElementById("cloud-net-status"),v=document.getElementById("cloud-api-input");v&&(v.value=Dr());async function D(){M&&(M.className="auth-msg ok",M.textContent=`🔄 Connecting to ${Dr()}...`);try{const U=await i.checkOnlineAndRestoreSession();M&&(M.className="auth-msg ok",M.textContent=`🟢 ONLINE · Connected to ${Dr()} (${U.storage})`),U.restored&&U.user&&le()}catch(U){M&&(M.className="auth-msg err",M.textContent=`🔴 OFFLINE — ${U.message}`)}}document.getElementById("btn-cloud-retry")?.addEventListener("click",()=>{v&&xg(v.value),D()}),document.querySelectorAll(".hub-tab").forEach(U=>{U.addEventListener("click",()=>{const Y=U.dataset.hubtab;document.querySelectorAll(".hub-tab").forEach(q=>q.classList.toggle("active",q===U)),document.querySelectorAll(".hub-panel").forEach(q=>q.classList.toggle("active",q.id===`hub-panel-${Y}`)),$()})}),document.getElementById("btn-hub-logout")?.addEventListener("click",()=>{i.logout(),T.classList.remove("visible"),b.classList.add("visible")});function V(){const U=document.getElementById("mode-cards-grid");if(!U)return;const Y=i.currentUser;U.innerHTML=Sg.map(q=>{const be=Y?.modeBest?.[q.id]||0;return`
        <button type="button" class="mode-card ${c===q.id?"active":""}" data-mode="${q.id}" style="--mode-col:${q.color}">
          <div class="mode-card-top">
            <span class="mode-icon">${q.icon}</span>
            <span class="mode-badge">${q.badge}</span>
          </div>
          <strong>${q.name}</strong>
          <p>${q.desc}</p>
          <small>Best Score: ${be.toLocaleString()}</small>
        </button>
      `}).join(""),U.querySelectorAll(".mode-card").forEach(q=>{q.addEventListener("click",()=>{c=q.dataset.mode,t?.(c),V(),z()})})}function z(){const U=document.getElementById("mode-specific-options"),Y=i.currentUser;!U||!Y||(c==="genshin"?(U.innerHTML=`
        <div class="sub-selector-title">✨ SELECT GENSHIN ELEMENTAL RESONATOR (Press [E] Skill · [Q] Burst · Hold [Space] Wind Glider)</div>
        <div class="selector-chips">
          ${Ds.map(q=>`
            <button type="button" class="sel-chip ${Y.selectedElement===q.id?"active":""}" data-elem="${q.id}" style="--chip-col:${q.color}">
              ${q.icon} <b>${q.name}</b> <small>${q.skill}</small>
            </button>`).join("")}
        </div>
      `,U.querySelectorAll("[data-elem]").forEach(q=>{q.addEventListener("click",()=>{i.updatePreferences({selectedElement:q.dataset.elem}),z()})})):c==="valorant"?(U.innerHTML=`
        <div class="sub-selector-title">⚡ SELECT VALORANT AGENT (Press [Q] Flash · [E] Smoke · [X] Ult · [F] Plant Spike · [B] Buy)</div>
        <div class="selector-chips">
          ${Nr.map(q=>`
            <button type="button" class="sel-chip ${Y.selectedAgent===q.id?"active":""}" data-agent="${q.id}" style="--chip-col:${q.color}">
              ⚡ <b>${q.name}</b> <small>${q.role}</small>
            </button>`).join("")}
        </div>
      `,U.querySelectorAll("[data-agent]").forEach(q=>{q.addEventListener("click",()=>{i.updatePreferences({selectedAgent:q.dataset.agent}),z()})})):c==="minecraft"?U.innerHTML=`
        <div class="sub-selector-title">⛏️ MINECRAFT VOXEL SANDBOX + SURVIVAL CONTROLS</div>
        <div class="mc-tip-bar">
          <span><b>5–0</b> Select Block (Grass, Stone, Wood, Brick, TNT, Glowstone)</span>
          <span><b>RMB</b> Place Block</span>
          <span><b>LMB</b> Shoot Mobs / Mine Voxels</span>
          <span><b>V</b> Toggle Creative Flight</span>
        </div>
      `:U.innerHTML="")}function J(){const U=i.currentUser,Y=document.getElementById("armory-skins-grid");if(!U||!Y)return;Y.innerHTML=Ur.map(G=>{const ne=U.unlockedSkins.includes(G.id),ce=U.equippedSkin===G.id;return`
        <div class="skin-card ${ce?"equipped":""}" style="--skin-col:${G.hex}">
          <div class="skin-swatch" style="background:linear-gradient(135deg, #111827, ${G.hex})"></div>
          <div class="skin-info">
            <span class="skin-rarity">${G.rarity}</span>
            <strong>${G.name}</strong>
          </div>
          <button type="button" class="skin-btn ${ce?"is-eq":""}" data-skin="${G.id}">
            ${ce?"✓ Equipped":ne?"Equip":`Buy (${G.price} CR)`}
          </button>
        </div>
      `}).join(""),Y.querySelectorAll("[data-skin]").forEach(G=>{G.addEventListener("click",()=>{try{const ne=i.buySkin(G.dataset.skin);n?.(ne.skin),$()}catch(ne){alert(ne.message)}})});const q=document.getElementById("ch-color-picker"),be=document.getElementById("ch-dot-toggle");q&&(q.value=U.crosshair?.color||"#00f0ff"),be&&(be.checked=U.crosshair?.dot!==!1)}document.getElementById("ch-color-picker")?.addEventListener("input",U=>{i.updatePreferences({crosshair:{color:U.target.value}}),s?.(i.currentUser.crosshair)}),document.getElementById("ch-dot-toggle")?.addEventListener("change",U=>{i.updatePreferences({crosshair:{dot:U.target.checked}}),s?.(i.currentUser.crosshair)}),document.getElementById("btn-wish-roll")?.addEventListener("click",()=>{const U=document.getElementById("wish-result-box");try{const{drop:Y,duplicateBonus:q,pity:be}=i.rollGenshinWish(),G="★".repeat(Y.rarity);U.innerHTML=`
        <div class="wish-pull-card rarity-${Y.rarity}" style="border-color:${Y.color}">
          <span class="wish-stars" style="color:${Y.color}">${G}</span>
          <strong>${Y.name}</strong>
          ${q?`<small>Duplicate Converted: +${q} Credits!</small>`:"<small>Unlocked in your Armory / Profile!</small>"}
          <small>5★ Pity Counter: ${be} / 10</small>
        </div>
      `,$()}catch(Y){U.innerHTML=`<div class="wish-err">${Y.message}</div>`}});function X(){const U=i.currentUser,Y=document.getElementById("missions-list");!U||!Y||(Y.innerHTML=fh.map(q=>{const be=Math.min(q.target,i.getMissionProgress(q)),G=be>=q.target,ne=U.claimedMissions.includes(q.id),ce=Math.round(be/q.target*100);return`
        <div class="mission-row ${ne?"claimed":G?"ready":""}">
          <div class="mission-main">
            <strong>${q.title}</strong>
            <p>${q.desc} (${be}/${q.target})</p>
            <div class="mission-bar"><div style="width:${ce}%"></div></div>
          </div>
          <div class="mission-right">
            <span class="mission-reward">+${q.rewardCredits} CR · +${q.rewardPrimos} ✨</span>
            <button type="button" class="mission-claim-btn" data-claim="${q.id}" ${!G||ne?"disabled":""}>
              ${ne?"Claimed":G?"Claim!":"In Progress"}
            </button>
          </div>
        </div>
      `}).join(""),Y.querySelectorAll("[data-claim]").forEach(q=>{q.addEventListener("click",()=>{try{i.claimMission(q.dataset.claim),$()}catch{}})}))}function j(){const U=document.getElementById("leaderboard-list");if(!U)return;const Y=i.getLeaderboard();U.innerHTML=Y.map((q,be)=>{const G=Fr(q.rankPoints),ne=be===0?"🥇":be===1?"🥈":be===2?"🥉":`#${be+1}`;return`
          <div class="lb-row ${q.isMe?"me":""}">
            <span class="lb-pos">${ne}</span>
            <div class="lb-user">
              <strong>${q.username} ${q.isMe?"(YOU)":""}</strong>
              <small>${q.title} · Lvl ${q.level}</small>
            </div>
            <span class="lb-tier" style="color:${G.color}">${G.icon} ${G.name} (${q.rankPoints} RP)</span>
            <span class="lb-kills">${q.kills} Kills · Best ${q.bestScore.toLocaleString()}</span>
          </div>
        `}).join("")}function ie(){const U=i.currentUser;if(!U)return;const Y=U.stats,q=Y.deaths>0?(Y.kills/Y.deaths).toFixed(2):Y.kills.toFixed(2),be=Y.shotsFired>0?Math.round(Y.shotsHit/Y.shotsFired*100):0,G=Fr(U.rankPoints);document.getElementById("prof-summary").innerHTML=`
      <div class="prof-stat"><span>RANK</span><strong style="color:${G.color}">${G.icon} ${G.name}</strong></div>
      <div class="prof-stat"><span>KILLS / K/D</span><strong>${Y.kills} (${q})</strong></div>
      <div class="prof-stat"><span>HEADSHOTS</span><strong>${Y.headshots}</strong></div>
      <div class="prof-stat"><span>ACCURACY</span><strong>${be}%</strong></div>
      <div class="prof-stat"><span>REACTIONS</span><strong>${Y.reactionsTriggered||0}</strong></div>
      <div class="prof-stat"><span>VOXELS</span><strong>${(Y.blocksMined||0)+(Y.blocksPlaced||0)}</strong></div>
    `;const ne=document.getElementById("prof-history");ne.innerHTML=U.history.length?U.history.slice(0,8).map(ce=>`
          <div class="hist-row">
            <span class="hist-mode">${ce.mode.toUpperCase()}</span>
            <strong>${ce.won?"🏆 WIN":"⚔️ MATCH"} · ${ce.score.toLocaleString()} pts</strong>
            <small>${ce.kills}K / ${ce.headshots}HS · +${ce.creditsGain}CR · +${ce.primosGain}✨</small>
          </div>`).join(""):'<div class="hist-empty">No matches recorded yet — deploy into any mode!</div>'}document.getElementById("btn-chpass-otp")?.addEventListener("click",async()=>{const U=document.getElementById("chpass-msg");try{const Y=i.currentUser;if(!Y)throw new Error("Sign in first to use password security.");await i.requestOtp("changepass",Y.email),U.textContent="6-digit OTP sent! Check the OTP Inbox toast.",U.className="auth-msg ok",U.style.display="block"}catch(Y){U.textContent=Y.message,U.className="auth-msg err",U.style.display="block"}}),document.getElementById("btn-chpass-save")?.addEventListener("click",async()=>{const U=document.getElementById("chpass-msg");try{await i.changePassword({currentPassword:document.getElementById("chpass-cur").value,newPassword:document.getElementById("chpass-new").value,otpCode:document.getElementById("chpass-otp").value}),document.getElementById("chpass-cur").value="",document.getElementById("chpass-new").value="",document.getElementById("chpass-otp").value="",U.textContent="✅ Password changed & SHA-256 hash updated!",U.className="auth-msg ok",U.style.display="block"}catch(Y){U.textContent=Y.message,U.className="auth-msg err",U.style.display="block"}}),document.getElementById("btn-export-save")?.addEventListener("click",()=>{const U=i.exportCurrentProfileJson();if(!U)return;const Y=new Blob([U],{type:"application/json"}),q=URL.createObjectURL(Y),be=document.createElement("a");be.href=q,be.download=`shadow-protocol-${i.currentUser.username}.json`,be.click(),URL.revokeObjectURL(q)}),document.getElementById("input-import-save")?.addEventListener("change",async U=>{const Y=U.target.files?.[0];if(Y)try{const q=await Y.text();i.importProfileStatsJson(q),$(),alert("✅ Save profile data imported & merged!")}catch(q){alert(`❌ Import failed: ${q.message}`)}});function $(){const U=i.currentUser;if(!U)return;const Y=Fr(U.rankPoints);document.getElementById("hub-user-name").textContent=`${U.avatarEmoji||"⚡"} ${U.username}`,document.getElementById("hub-user-rank").textContent=`${Y.icon} ${Y.name} · LVL ${U.level}`,document.getElementById("hub-user-rank").style.color=Y.color;const q=document.getElementById("hub-bp");q&&(q.textContent=`🎟️ BP T${U.battlePassTier||1}/30`),document.getElementById("hub-credits").textContent=`${U.credits.toLocaleString()} CR`,document.getElementById("hub-primos").textContent=`${U.primogems.toLocaleString()} ✨`;const be=document.getElementById("wish-pity-text");be&&(be.textContent=`5★ Guaranteed Pity: ${U.wishPity||0} / 10 · Balance: ${U.primogems} ✨`);const G=Ur.find(ne=>ne.id===U.equippedSkin)||Ur[0];n?.(G),s?.(U.crosshair),V(),z(),J(),X(),j(),ie()}function le(){b.classList.remove("visible"),T.classList.add("visible"),$()}return document.getElementById("btn-deploy")?.addEventListener("click",async()=>{if(h==="multi")try{u("Connecting to Multiplayer Server...",""),await a?.({op:"create",url:g?.value.trim(),mode:c,fillBots:!!document.getElementById("mp-fill-bots")?.checked})}catch(U){u(U.message,"err")}else r?.(c)}),b.classList.add("visible"),T.classList.remove("visible"),D(),{getSelectedMode:()=>c,refreshHubData:$,openHub:()=>le()}}const Er={potato:{label:"Ultra-FPS (Potato)",dpr:.65,minDpr:.5,maxDpr:.75,shadows:!1,shadowType:na,maxEnemies:5,particleScale:.35,dustVisible:!1,radarInterval:.14,farClip:185},low:{label:"Low (High FPS)",dpr:.8,minDpr:.55,maxDpr:.85,shadows:!1,shadowType:na,maxEnemies:6,particleScale:.55,dustVisible:!1,radarInterval:.11,farClip:210},medium:{label:"Medium (Balanced)",dpr:1,minDpr:.65,maxDpr:1,shadows:!0,shadowType:na,maxEnemies:7,particleScale:.8,dustVisible:!0,radarInterval:.08,farClip:240},high:{label:"High (Crisp)",dpr:Math.min(window.devicePixelRatio||1,1.35),minDpr:.8,maxDpr:Math.min(window.devicePixelRatio||1,1.4),shadows:!0,shadowType:Pc,maxEnemies:8,particleScale:1,dustVisible:!0,radarInterval:.066,farClip:260}};function Ig(i){const e=Number(navigator.hardwareConcurrency||4),t=Number(navigator.deviceMemory||0);let n="WebGL GPU",s="medium";try{const o=i.getContext(),l=o.getExtension("WEBGL_debug_renderer_info");l&&(n=String(o.getParameter(l.UNMASKED_RENDERER_WEBGL)||"WebGL GPU"));const c=n.toLowerCase();/(rtx|rx\s*6\d00|rx\s*7\d00|rx\s*8\d00|rx\s*9\d00|apple\s*m[2-5]|gtx\s*16|gtx\s*10[78]|radeon\s*pro)/i.test(c)?s="high":/(gtx|rx\s*5|arc|iris\s*xe|apple\s*m1|radeon\s*vega|mx[345]50)/i.test(c)?s="medium":/(swiftshader|llvmpipe|software|intel.*uhd|intel.*hd|mali|adreno|angle.*basic)/i.test(c)&&(s="low")}catch{}let r="medium";return s==="low"||e<=2||t>0&&t<=4?r=e<=2?"potato":"low":s==="high"&&e>=6&&(t===0||t>=8)&&(r="high"),{gpuName:n.replace(/^ANGLE\s*\([^,]+,\s*/i,"").replace(/Direct3D11.*$/i,"").replace(/OpenGL.*$/i,"").replace(/\)$/,"").trim().slice(0,28)||"WebGL GPU",gpuTier:s,cpuCores:e,ramGb:t||null,recommendedPreset:r}}class Dg{constructor(e,t,n,s){this.renderer=e,this.camera=t,this.arena=n,this.fx=s,this.hw=Ig(e),this.modeKey="auto",this.activePresetKey=this.hw.recommendedPreset,this.drsEnabled=!0,this.currentDpr=Er[this.activePresetKey].dpr,this.fps=60,this.frameMs=16.6,this._accumTime=0,this._accumFrames=0,this._drsCooldown=0}get config(){return Er[this.activePresetKey]||Er.medium}applyPreset(e){e==="auto"?(this.modeKey="auto",this.activePresetKey=this.hw.recommendedPreset,this.drsEnabled=!0):Er[e]?(this.modeKey=e,this.activePresetKey=e,this.drsEnabled=e==="potato"||e==="low"):(this.modeKey="auto",this.activePresetKey=this.hw.recommendedPreset,this.drsEnabled=!0);const t=this.config;return this.currentDpr=t.dpr,this.renderer.setPixelRatio(this.currentDpr),this.renderer.setSize(window.innerWidth,window.innerHeight,!1),this.renderer.shadowMap.enabled=t.shadows,this.renderer.shadowMap.type=t.shadowType,this.arena?.sun&&(this.arena.sun.castShadow=t.shadows,t.shadows&&(this.renderer.shadowMap.needsUpdate=!0,this.arena.sun.shadow.needsUpdate=!0)),this.arena?.dustPoints&&(this.arena.dustPoints.visible=t.dustVisible),this.camera&&(this.camera.far=t.farClip,this.camera.updateProjectionMatrix()),this.fx?.setParticleScale&&this.fx.setParticleScale(t.particleScale),this.activePresetKey}tick(e){if(this._accumTime+=e,this._accumFrames++,this._drsCooldown>0&&(this._drsCooldown-=e),this._accumTime>=.45){if(this.fps=Math.round(this._accumFrames/this._accumTime),this.frameMs=Number((this._accumTime/Math.max(1,this._accumFrames)*1e3).toFixed(1)),this._accumTime=0,this._accumFrames=0,this.drsEnabled&&this._drsCooldown<=0){const t=this.config;this.fps<50&&this.currentDpr>t.minDpr?(this.currentDpr=Math.max(t.minDpr,Number((this.currentDpr-.08).toFixed(2))),this.renderer.setPixelRatio(this.currentDpr),this.renderer.setSize(window.innerWidth,window.innerHeight,!1),this._drsCooldown=1.6):this.fps>=60&&this.currentDpr<t.maxDpr&&(this.currentDpr=Math.min(t.maxDpr,Number((this.currentDpr+.05).toFixed(2))),this.renderer.setPixelRatio(this.currentDpr),this.renderer.setSize(window.innerWidth,window.innerHeight,!1),this._drsCooldown=2.4)}return!0}return!1}getTelemetrySummary(){const e=this.renderer.info?.render?.calls??0,t=this.renderer.info?.render?.triangles??0,n=performance?.memory?.usedJSHeapSize?Math.round(performance.memory.usedJSHeapSize/(1024*1024)):null;return{fps:this.fps,frameMs:this.frameMs,dprPct:Math.round(this.currentDpr*100),drawCalls:e,tris:t,heapMb:n,preset:this.activePresetKey.toUpperCase(),hw:this.hw}}}const Yi={body:new ct(.56,.72,.32),legs:new ct(.46,.78,.28),head:new wn(.22,10,8),visor:new ct(.3,.09,.09),rifle:new ct(.08,.12,.75),shadow:new jr(.56,12)},Qn={blueBody:new Qe({color:1920728,specular:6333946,shininess:45}),redBody:new Qe({color:12456508,specular:16478597,shininess:45}),ffaBody:new Qe({color:14251782,specular:16569165,shininess:45}),pants:new bi({color:1976635}),gun:new Qe({color:1120295,specular:9741240,shininess:70}),visorBlue:new qe({color:61695}),visorRed:new qe({color:16722517}),shadow:new qe({color:0,transparent:!0,opacity:.45,depthWrite:!1})};function Ug(i,e){const t=document.createElement("canvas");t.width=256,t.height=64;const n=t.getContext("2d");n.fillStyle="rgba(6, 11, 22, 0.78)",n.fillRect(10,12,236,40),n.strokeStyle=e==="blue"?"#38bdf8":e==="ffa"?"#facc15":"#ff4655",n.lineWidth=3,n.strokeRect(10,12,236,40),n.fillStyle="#ffffff",n.font="bold 24px sans-serif",n.textAlign="center",n.textBaseline="middle",n.fillText(String(i||"Player").slice(0,14),128,33);const s=new wi(t);s.colorSpace=Ut;const r=new Qc({map:s,transparent:!0,depthTest:!1}),a=new au(r);return a.scale.set(1.75,.44,1),a.position.set(0,2.25,0),a}class Mc{constructor(e,t){this.id=e.id,this.name=e.name||"Player",this.team=e.team||"red",this.hp=e.hp??100,this.kills=e.kills||0,this.deaths=e.deaths||0,this.targetPos=new A(e.pos?.x||0,e.pos?.y||0,e.pos?.z||0),this.targetYaw=e.yaw||0,this.root=new zt,this.root.position.copy(this.targetPos),t.add(this.root),this.hitMeshes=[];const n=this.team==="blue"?Qn.blueBody:this.team==="ffa"?Qn.ffaBody:Qn.redBody,s=this.team==="blue"?Qn.visorBlue:Qn.visorRed,r=(f,p)=>(f.userData={type:"remotePlayer",remotePlayer:this,hitbox:p},this.hitMeshes.push(f),f),a=new ue(Yi.shadow,Qn.shadow);a.rotation.x=-Math.PI/2,a.position.y=.03,this.root.add(a);const o=r(new ue(Yi.legs,Qn.pants),"body");o.position.y=.39;const l=r(new ue(Yi.body,n),"body");l.position.y=1.14;const c=r(new ue(Yi.head,n),"head");c.position.y=1.68;const h=r(new ue(Yi.visor,s),"head");h.position.set(0,1.68,-.18);const d=new ue(Yi.rifle,Qn.gun);d.position.set(.3,1.15,-.42),this.nameSprite=Ug(this.name,this.team),this.root.add(o,l,c,h,d,this.nameSprite)}update(e){this.root.position.lerp(this.targetPos,Math.min(1,e*14));let t=this.targetYaw-this.root.rotation.y;for(;t>Math.PI;)t-=Math.PI*2;for(;t<-Math.PI;)t+=Math.PI*2;this.root.rotation.y+=t*Math.min(1,e*14)}dispose(e){e.remove(this.root),this.nameSprite.material.map?.dispose(),this.nameSprite.material.dispose()}}class Ng{constructor(e,t={}){this.scene=e,this.cb=t,this.ws=null,this.connected=!1,this.inRoom=!1,this.selfId=null,this.roomCode=null,this.roomMode="tdm",this.myTeam="blue",this.fillBots=!0,this.pingMs=0,this.remotePlayers=new Map,this._stateAccum=0,this._pingTimer=null}getDefaultServerUrl(){const e=window.location.protocol==="https:"?"wss:":"ws:",t=window.location.hostname||"127.0.0.1",n=window.location.port||"4173";return t==="127.0.0.1"||t==="localhost"?`ws://${t}:4173/ws`:`${e}//${t}${`:${n}`}/ws`}connect(e){return new Promise((t,n)=>{const s=(e||this.getDefaultServerUrl()).trim();this.disconnect();let r=!1;const a=new WebSocket(s);this.ws=a;const o=setTimeout(()=>{if(!r){r=!0;try{a.close()}catch{}n(new Error("Connection timed out. Start the Multiplayer Server (Launch-Shadow-Omniverse-Windows.bat or npm run server)."))}},4500);a.onopen=()=>{clearTimeout(o),this.connected=!0,r||(r=!0,t(!0)),this._pingTimer=setInterval(()=>{this.connected&&this.send({type:"ping",t:performance.now()})},3e3)},a.onerror=()=>{clearTimeout(o),r||(r=!0,n(new Error(`Could not connect to ${s}. Make sure the Multiplayer Server is running.`)))},a.onclose=()=>{this.connected=!1,this.inRoom=!1,this._pingTimer&&clearInterval(this._pingTimer),this.clearRemoteAvatars(),this.cb.onDisconnect?.()},a.onmessage=l=>{try{this._handleMessage(JSON.parse(l.data))}catch{}}})}disconnect(){if(this._pingTimer&&clearInterval(this._pingTimer),this.ws){try{this.ws.close()}catch{}this.ws=null}this.connected=!1,this.inRoom=!1,this.roomCode=null,this.clearRemoteAvatars()}clearRemoteAvatars(){for(const e of this.remotePlayers.values())e.dispose(this.scene);this.remotePlayers.clear()}send(e){this.ws&&this.ws.readyState===WebSocket.OPEN&&this.ws.send(JSON.stringify(e))}createRoom({mode:e,name:t,skin:n,fillBots:s=!0}){this.send({type:"create_room",mode:e,name:t,skin:n,fillBots:s})}joinRoom({code:e,name:t,skin:n}){this.send({type:"join_room",code:e,name:t,skin:n})}leaveRoom(){this.send({type:"leave_room"}),this.inRoom=!1,this.roomCode=null,this.clearRemoteAvatars()}sendChat(e){this.inRoom&&e.trim()&&this.send({type:"chat",text:e.trim()})}sendShoot(e,t){this.inRoom&&this.send({type:"shoot",from:{x:+e.x.toFixed(2),y:+e.y.toFixed(2),z:+e.z.toFixed(2)},to:{x:+t.x.toFixed(2),y:+t.y.toFixed(2),z:+t.z.toFixed(2)}})}sendHit(e,t,n,s){this.inRoom&&this.send({type:"hit",targetId:e,damage:t,isHeadshot:n,weapon:s})}sendVoxel(e,t,n,s,r=""){this.inRoom&&this.send({type:"voxel",op:e,x:t,y:n,z:s,typeId:r})}update(e,t,n,s,r,a,o){for(const l of this.remotePlayers.values())l.update(e);!this.inRoom||!this.connected||(this._stateAccum+=e,this._stateAccum>=.05&&(this._stateAccum=0,this.send({type:"state",pos:{x:+t.x.toFixed(2),y:+t.y.toFixed(2),z:+t.z.toFixed(2)},yaw:+n.toFixed(3),pitch:+s.toFixed(3),weapon:r,hp:Math.ceil(a),crouch:o})))}collectHitMeshes(e){for(const t of this.remotePlayers.values())if(!(this.roomMode!=="ffa"&&t.team===this.myTeam))for(let n=0;n<t.hitMeshes.length;n++)e.push(t.hitMeshes[n])}_handleMessage(e){if(e.type==="pong"){this.pingMs=Math.max(1,Math.round(performance.now()-e.t));return}if(e.type==="error"){this.cb.onError?.(e.message);return}if(e.type==="rooms_list"){this.cb.onRoomsList?.(e.rooms||[]);return}if(e.type==="room_joined"){this.inRoom=!0,this.selfId=e.selfId,this.roomCode=e.code,this.roomMode=e.mode,this.myTeam=e.team,this.fillBots=e.fillBots!==!1,this.clearRemoteAvatars();for(const t of e.players||[])t.id!==this.selfId&&this.remotePlayers.set(t.id,new Mc(t,this.scene));this.cb.onRoomJoined?.(e);return}if(e.type==="player_joined"){const t=e.player;t&&t.id!==this.selfId&&!this.remotePlayers.has(t.id)&&(this.remotePlayers.set(t.id,new Mc(t,this.scene)),this.cb.onPlayerJoined?.(t));return}if(e.type==="player_left"){const t=this.remotePlayers.get(e.id);t&&(t.dispose(this.scene),this.remotePlayers.delete(e.id),this.cb.onPlayerLeft?.(e));return}if(e.type==="player_state"){const t=this.remotePlayers.get(e.id);t&&e.pos&&(t.targetPos.set(e.pos.x,e.pos.y,e.pos.z),t.targetYaw=e.yaw||0,t.hp=e.hp??t.hp);return}if(e.type==="player_shoot"){this.cb.onRemoteShoot?.(e);return}if(e.type==="took_damage"){this.cb.onTookDamage?.(e);return}if(e.type==="pvp_kill"){for(const t of e.players||[]){const n=this.remotePlayers.get(t.id);n&&(n.kills=t.kills,n.deaths=t.deaths,n.hp=t.hp)}this.cb.onPvpKill?.(e);return}if(e.type==="voxel_sync"){this.cb.onVoxelSync?.(e);return}e.type==="chat"&&this.cb.onChat?.(e)}}const Sc={recruit:{hp:.78,speed:.88,damage:.65,label:"Recruit"},veteran:{hp:1,speed:1,damage:1,label:"Veteran"},specops:{hp:1.32,speed:1.16,damage:1.35,label:"Spec-Ops"}},ph="shadow_protocol_quality_v2",Ti=document.getElementById("game-canvas"),Vn=new eg({canvas:Ti,antialias:!1,powerPreference:"high-performance",stencil:!1,preserveDrawingBuffer:!1});Vn.setSize(window.innerWidth,window.innerHeight);Vn.shadowMap.enabled=!0;Vn.shadowMap.autoUpdate=!1;Vn.toneMapping=Lc;Vn.toneMappingExposure=1.15;const sn=new su,dt=new nn(74,window.innerWidth/window.innerHeight,.08,240);dt.rotation.order="YXZ";sn.add(dt);const ht=hg(sn),Re=new pg(dt),At=new vg(sn),es=new Dg(Vn,dt,ht,At),k=new Ag(sn),Ze=new Pg(sn,ht.colliders,ht.shootableMeshes),Wn=new Mg,Br=new gu;new A;const ws=new A,Ec=new A;let Ps=!1;const un=new A,Ba=new A,Oa=new A,ka=new A,Ki=new A,$r=new A,bc=new A,Zi=new A,za=new A,br=new A,Ga=new A,Tr=new A,As=[],E={phase:"menu",mode:"survival",difficulty:"veteran",quality:localStorage.getItem(ph)||"auto",sensitivity:1,hp:100,maxHp:100,armor:100,maxArmor:100,stamina:100,grenades:3,wave:1,score:0,kills:0,deaths:0,headshots:0,shotsFired:0,shotsHit:0,blocksMined:0,blocksPlaced:0,reactionsTriggered:0,spikesPlanted:0,streakCount:0,streakTimer:0,waveDelayTimer:0,pendingSpawns:[],spawnTimer:0,cameraShake:0,damageFlash:0,damageDirTimer:0,hitmarkerTimer:0,hsPopupTimer:0,bannerTimer:0,footstepTimer:0,mcTimeOfDay:0,mapId:"compound",fullMapOpen:!1},K={pos:new A(0,0,2),vel:new A,yaw:0,pitch:0,camRoll:0,landDip:0,headBob:0,onGround:!0,crouching:!1,eyeHeight:1.72,radius:.45},Wt={};let Ai=!1,Je=[];const ae={hud:document.getElementById("hud"),menu:document.getElementById("menu-overlay"),pause:document.getElementById("pause-overlay"),gameover:document.getElementById("gameover-overlay"),buyOverlay:document.getElementById("val-buy-overlay"),tabBoard:document.getElementById("tab-scoreboard"),tabRows:document.getElementById("tab-sb-rows"),tabTitle:document.getElementById("tab-sb-title"),crosshair:document.getElementById("crosshair"),scope:document.getElementById("sniper-scope"),hitmarker:document.getElementById("hitmarker"),hsPopup:document.getElementById("headshot-popup"),dmgVig:document.getElementById("damage-vignette"),dmgDirRing:document.getElementById("damage-dir-ring"),banner:document.getElementById("center-banner"),modeStrip:document.getElementById("hud-mode-strip"),actionPrompt:document.getElementById("hud-action-prompt"),abilityBar:document.getElementById("hud-ability-bar"),voxelBar:document.getElementById("voxel-hotbar"),controlsHint:document.getElementById("hud-controls-hint"),floaters:document.getElementById("damage-floaters"),killfeed:document.getElementById("killfeed"),wave:document.getElementById("hud-wave"),enemies:document.getElementById("hud-enemies"),score:document.getElementById("hud-score"),fps:document.getElementById("hud-fps"),hwStat:document.getElementById("hud-hw-stat"),mpChatWrap:document.getElementById("mp-chat-wrap"),mpChatLog:document.getElementById("mp-chat-log"),mpChatInput:document.getElementById("mp-chat-input"),hpNum:document.getElementById("hud-hp-num"),hpBar:document.getElementById("hud-hp-bar"),armorNum:document.getElementById("hud-armor-num"),armorBar:document.getElementById("hud-armor-bar"),stamBar:document.getElementById("hud-stam-bar"),weaponName:document.getElementById("hud-weapon-name"),ammoMag:document.getElementById("hud-ammo-mag"),ammoRes:document.getElementById("hud-ammo-res"),nades:document.getElementById("hud-nades"),reloadWrap:document.getElementById("reload-bar-wrap"),reloadFill:document.getElementById("reload-fill"),radarCanvas:document.getElementById("radar-canvas"),radarCtx:document.getElementById("radar-canvas").getContext("2d"),slots:document.querySelectorAll(".weapon-hotbar .slot[data-slot]"),vslots:document.querySelectorAll("#voxel-hotbar .vslot[data-vslot]")},st={};function mh(i){const e=i||"auto";E.quality=e,localStorage.setItem(ph,e),es.applyPreset(e),document.querySelectorAll(".qual-btn").forEach(t=>{t.classList.toggle("active",t.dataset.qual===e)})}function wr(i,e,t="blue"){if(!ae.mpChatLog)return;const n=document.createElement("div");n.className="mp-chat-line";const s=t==="red"?"#ff4655":t==="ffa"?"#facc15":"#00e5ff";for(n.innerHTML=`<b style="color:${s}">${i}:</b> ${e.replace(/</g,"&lt;")}`,ae.mpChatLog.appendChild(n);ae.mpChatLog.children.length>6;)ae.mpChatLog.removeChild(ae.mpChatLog.firstChild);setTimeout(()=>n.remove(),14e3)}const $e=new Ng(sn,{onRoomJoined:i=>{if(E.mode=i.mode||E.mode,Ri(!0),E.mode==="minecraft"&&Array.isArray(i.voxels))for(const e of i.voxels)Ze.placeBlockAt(e.x,e.y,e.z,e.typeId,!0);_t(`🌐 ROOM ${i.code} (${i.team.toUpperCase()}) — SHARE CODE WITH FRIENDS!`,3.4),wr("SYSTEM",`Joined Room ${i.code} as ${i.team.toUpperCase()}. Press [T] to chat.`,"blue")},onPlayerJoined:i=>{wr("SYSTEM",`${i.name} joined (${i.team.toUpperCase()})!`,i.team),_t(`👤 ${i.name} JOINED THE MATCH!`,1.8)},onPlayerLeft:i=>{wr("SYSTEM",`${i.name} left the room.`,"red")},onRemoteShoot:i=>{!i.from||!i.to||(ws.set(i.from.x,i.from.y,i.from.z),Ec.set(i.to.x,i.to.y,i.to.z),At.spawnTracer(ws,Ec,i.team!==$e.myTeam),Lt.playEnemyShot(K.pos.distanceTo(ws)))},onTookDamage:i=>{i.fromPos&&ws.set(i.fromPos.x,i.fromPos.y,i.fromPos.z),tl(i.damage,i.fromPos?ws:null)},onPvpKill:i=>{No(i.killerName,i.victimName,i.isHeadshot),E.mode==="tdm"&&(k.tdmBlue=i.blueScore??k.tdmBlue,k.tdmRed=i.redScore??k.tdmRed,Ns()),i.killerId===$e.selfId&&(E.kills++,i.isHeadshot&&E.headshots++,E.score+=i.isHeadshot?300:200,_t(`🔥 ELIMINATED ${i.victimName}!`,1.4))},onVoxelSync:i=>{Ze.active&&(i.op==="place"?Ze.placeBlockAt(i.x,i.y,i.z,i.typeId,!0):i.op==="break"&&Ze.breakBlockByKey(`${i.x},${i.y},${i.z}`,!1))},onChat:i=>{wr(i.from,i.text,i.team)},onError:i=>{_t(`⚠️ MP: ${i}`,2.5)},onDisconnect:()=>{ae.mpChatWrap?.classList.add("hidden")}});function Fg(i){if(!i)return;const e=i.color||"#00f0ff";ae.crosshair.querySelectorAll(".ch-line, .ch-dot").forEach(n=>{n.style.background=e});const t=ae.crosshair.querySelector(".ch-dot");t&&(t.style.display=i.dot===!1?"none":"block")}function _t(i,e=2){ae.banner.textContent=i,ae.banner.classList.add("show"),E.bannerTimer=e}function si(i,e,t="#ffffff",n=!1){if(Tr.copy(i).project(dt),Tr.z>1)return;const s=(Tr.x*.5+.5)*window.innerWidth,r=(-Tr.y*.5+.5)*window.innerHeight,a=document.createElement("div");a.className="dmg-float",a.textContent=e,a.style.left=`${s+(Math.random()-.5)*26}px`,a.style.top=`${r-12}px`,a.style.color=t,n&&(a.style.fontSize="20px"),ae.floaters.appendChild(a),setTimeout(()=>a.remove(),860)}function No(i,e,t=!1){const n=document.createElement("div");for(n.className=`kf-item${t?" hs":""}`,n.innerHTML=`<span class="kf-you">${i}</span> <span class="kf-wep">${t?"☠ HS":"➔"}</span> <span class="kf-vic">${e}</span>`,ae.killfeed.prepend(n);ae.killfeed.children.length>5;)ae.killfeed.removeChild(ae.killfeed.lastChild);setTimeout(()=>n.remove(),4800)}const Bg=Lg(Wn,{hwInfo:es.hw,defaultMpUrl:$e.getDefaultServerUrl(),onModeSelected:i=>{E.mode=i},onSkinEquipped:i=>{Re.applySkin(i)},onCrosshairChanged:i=>{Fg(i)},onDeploy:i=>{$e.inRoom&&$e.leaveRoom(),E.mode=i||"survival",Ri(!0)},onMultiplayerAction:async i=>{const e=Wn.currentUser,t=e?.username||"Operative",n=e?.equippedSkin||"tactical";$e.connected||await $e.connect(i.url),i.op==="create"?$e.createRoom({mode:i.mode,name:t,skin:n,fillBots:i.fillBots}):i.op==="join"&&$e.joinRoom({code:i.code,name:t,skin:n})}});mh(E.quality);function qn(){const i=Math.ceil(E.hp);i!==st.hp&&(st.hp=i,ae.hpNum.textContent=i,ae.hpBar.style.width=`${Math.max(0,E.hp/E.maxHp*100)}%`);const e=Math.ceil(E.armor);e!==st.armor&&(st.armor=e,ae.armorNum.textContent=e,ae.armorBar.style.width=`${Math.max(0,E.armor/E.maxArmor*100)}%`);const t=Math.round(E.stamina);t!==st.stam&&(st.stam=t,ae.stamBar.style.width=`${t}%`);const n=Re.current;Re.currentIndex!==st.wIdx&&(st.wIdx=Re.currentIndex,ae.weaponName.textContent=n.def.name,ae.slots.forEach(p=>p.classList.toggle("active",Number(p.dataset.slot)===Re.currentIndex))),n.mag!==st.mag&&(st.mag=n.mag,ae.ammoMag.textContent=n.mag,ae.ammoMag.classList.toggle("low",n.mag<=Math.ceil(n.def.magSize*.25))),n.reserve!==st.res&&(st.res=n.reserve,ae.ammoRes.textContent=n.reserve),E.grenades!==st.nades&&(st.nades=E.grenades,ae.nades.textContent=`FRAG ×${E.grenades}`);const s=E.mode==="valorant"?`ROUND ${k.valRound}`:E.mode==="tdm"?`TDM · BLUE ${k.tdmBlue}`:E.mode==="ffa"?`FFA · ${k.ffaKills}/${k.ffaTarget}`:E.mode==="minecraft"?`MC DAY ${E.wave}`:E.mode==="genshin"?`${k.element.icon} ${k.element.name}`:`WAVE ${E.wave}`;s!==st.waveLabel&&(st.waveLabel=s,ae.wave.textContent=s);let r=E.pendingSpawns.length;for(let p=0;p<Je.length;p++)Je[p].alive&&Je[p].team!=="blue"&&r++;r!==st.alive&&(st.alive=r,ae.enemies.textContent=`HOSTILES: ${r}`),E.score!==st.score&&(st.score=E.score,ae.score.textContent=`SCORE: ${E.score.toLocaleString()}`),ae.mpChatWrap?.classList.toggle("hidden",!$e.inRoom||E.phase!=="playing");let a="";const o=$e.inRoom?`🌐 ROOM ${$e.roomCode} (${$e.remotePlayers.size+1}P) · `:"";if(E.mode==="valorant")a=o+(k.spikePlanted?`⚡ SITE ${k.spikeSite} SPIKE: ${k.spikeTimer.toFixed(1)}s · BLUE ${k.valScoreBlue}-${k.valScoreRed} RED · ${k.valCredits} CR [B]`:`⚡ VALORANT R${k.valRound} · BLUE ${k.valScoreBlue}-${k.valScoreRed} RED · ${k.valCredits} CR [B]`);else if(E.mode==="genshin")a=`${o}${k.element.icon} GENSHIN ${k.element.name} · REACTIONS: ${E.reactionsTriggered} · ENERGY: ${Math.round(k.ultPoints)}% · ${k.isGliding?"🪂 GLIDING":"HOLD SPACE GLIDE"}`;else if(E.mode==="tdm")a=`${o}🔵 BLUE ${k.tdmBlue} — ${k.tdmRed} RED 🔴 (TO ${k.tdmTarget})`;else if(E.mode==="ffa")a=`${o}💀 FFA · KILLS: ${k.ffaKills}/${k.ffaTarget} · K/D: ${E.kills}/${E.deaths}`;else if(E.mode==="minecraft"){const p=Math.sin(E.mcTimeOfDay)<0;a=`${o}⛏️ MC ${p?"🌙 NIGHT":"☀️ DAY"} · BLOCKS: ${Ze.blocks.size} · ${Ze.creativeFly?"🕊️ FLY":"⚔️ SURVIVAL"}`}else $e.inRoom&&(a=`🌐 CO-OP ROOM ${$e.roomCode} (${$e.remotePlayers.size+1} PLAYERS) · WAVE ${E.wave}`);ae.modeStrip.classList.toggle("hidden",!a),a&&a!==st.stripText&&(st.stripText=a,ae.modeStrip.textContent=a);const l=E.mode==="valorant"||E.mode==="genshin";if(ae.abilityBar.classList.toggle("hidden",!l),l){const p=document.getElementById("ab-q"),g=document.getElementById("ab-e"),_=document.getElementById("ab-x");E.mode==="valorant"?(document.getElementById("ab-q-name").textContent="FLASH",document.getElementById("ab-q-cd").textContent=k.qCooldown>0?`${k.qCooldown.toFixed(1)}s`:"READY",p.classList.toggle("cd",k.qCooldown>0),document.getElementById("ab-e-name").textContent="SMOKE",document.getElementById("ab-e-cd").textContent=k.eCooldown>0?`${k.eCooldown.toFixed(1)}s`:"READY",g.classList.toggle("cd",k.eCooldown>0),_.style.display="block",document.getElementById("ab-x-name").textContent=k.overdriveTimer>0?"ACTIVE!":"OVERDRIVE",document.getElementById("ab-x-cd").textContent=k.overdriveTimer>0?`${k.overdriveTimer.toFixed(1)}s`:`${k.ultPoints}/${k.ultMax}`,_.classList.toggle("cd",k.ultPoints<k.ultMax&&k.overdriveTimer<=0)):(document.getElementById("ab-q-name").textContent="BURST",document.getElementById("ab-q-cd").textContent=k.ultPoints>=100&&k.qCooldown<=0?"READY!":`${Math.round(k.ultPoints)}%`,p.classList.toggle("cd",k.ultPoints<100||k.qCooldown>0),document.getElementById("ab-e-name").textContent=k.element.name,document.getElementById("ab-e-cd").textContent=k.eCooldown>0?`${k.eCooldown.toFixed(1)}s`:"READY",g.classList.toggle("cd",k.eCooldown>0),_.style.display="none")}const c=E.mode==="minecraft";if(ae.voxelBar.classList.toggle("hidden",!c),c){ae.vslots.forEach(g=>g.classList.toggle("active",Number(g.dataset.vslot)===Ze.selectedIndex));for(const g of Ji){const _=document.getElementById(`vqty-${g.id}`);_&&(_.textContent=Ze.creativeFly?"∞":String(Ze.inventory[g.id]||0))}const p=document.getElementById("vslot-fly");p&&(p.classList.toggle("on",Ze.creativeFly),p.querySelector("span").textContent=Ze.creativeFly?"FLY: ON":"FLY: OFF")}let h="";if(k.respawnTimer>0)h=`💀 ELIMINATED — RESPAWNING IN ${k.respawnTimer.toFixed(1)}s...`;else if(E.mode==="valorant"){const p=k.canPlantSpike(K.pos);p&&(h=`⚡ PRESS [F] TO PLANT SPIKE AT SITE ${p.label}`)}if(ae.actionPrompt.classList.toggle("hidden",!h),h&&(ae.actionPrompt.textContent=h),Re.isReloading!==st.reloading&&(st.reloading=Re.isReloading,ae.reloadWrap.classList.toggle("hidden",!Re.isReloading)),Re.isReloading){const p=Math.min(100,Math.round(Re.reloadProgress*100));p!==st.reloadPct&&(st.reloadPct=p,ae.reloadFill.style.width=`${p}%`)}const d=Re.isAds&&n.def.isSniper&&E.phase==="playing"&&E.mode!=="minecraft";d!==st.scoped&&(st.scoped=d,ae.scope.classList.toggle("active",d));const f=d||E.phase!=="playing";f!==st.crosshairHidden&&(st.crosshairHidden=f,ae.crosshair.style.display=f?"none":"block")}function Og(){if(!Wt.Tab||E.phase!=="playing"){ae.tabBoard.classList.add("hidden");return}ae.tabBoard.classList.remove("hidden");const i=Wn.currentUser?.username||"YOU";ae.tabTitle.textContent=`${E.mode.toUpperCase()} — LIVE MATCH SCOREBOARD`;const e=[`<div class="sb-row blue"><strong>⭐ ${i} (YOU)</strong><span>${E.kills}K / ${E.deaths}D · ${E.headshots} HS · ${E.score.toLocaleString()} pts</span></div>`];for(const t of $e.remotePlayers.values()){const n=t.team==="blue"?"blue":"red";e.push(`<div class="sb-row ${n}"><strong>🌐 ${t.name} (${t.team.toUpperCase()})</strong><span>${t.kills}K / ${t.deaths}D · HP ${Math.max(0,Math.ceil(t.hp))}</span></div>`)}for(const t of Je){const n=t.team==="blue"?"blue":"red",s=t.team==="blue"?"🔵 ALLY":t.team==="ffa"?"💀 RIVAL":"🔴 HOSTILE";e.push(`<div class="sb-row ${n}"><span>${s} ${t.displayName} ${t.alive?"":"(DEAD)"}</span><span>${t.botKills} Kills · HP ${Math.max(0,Math.ceil(t.hp))}</span></div>`)}ae.tabRows.innerHTML=e.slice(0,11).join("")}function gh(i=!1){const e=[...ht.spawnPoints].sort((s,r)=>i?s.distanceToSquared(K.pos)-r.distanceToSquared(K.pos):r.distanceToSquared(K.pos)-s.distanceToSquared(K.pos)),n=e[Math.floor(Math.random()*Math.min(4,e.length))].clone();return n.x+=(Math.random()-.5)*3,n.z+=(Math.random()-.5)*3,n}function kg(i=1){const e=Sc[E.difficulty]||Sc.veteran;return{hp:e.hp*i*(1+(E.wave-1)*.08),speed:e.speed*(1+Math.min(.25,(E.wave-1)*.025)),damage:e.damage*(1+(E.wave-1)*.05)}}function Or(i,e="red",t=null){const n=gh(e==="blue"),s=new _g(i,n,kg(),sn,{team:e,displayName:t});if(E.mode==="genshin"&&e!=="blue"&&Math.random()<.65){const r=Ds.filter(o=>o.id!==k.element.id),a=r[Math.floor(Math.random()*r.length)];s.setElementalAura(a.id,18)}return Je.push(s),s}function Us(i){E.wave=i;const e=[];if(E.mode==="valorant")e.push("trooper","trooper","breacher","marksman",i>=3?"juggernaut":"trooper"),_t(`⚡ VALORANT ROUND ${i} — PLANT SPIKE [F] OR ELIMINATE DEFENDERS!`,2.8);else if(E.mode==="minecraft"){const t=4+i*2;for(let n=0;n<t;n++)e.push(n%3===0?"creeper":"zombie");_t(`⛏️ MINECRAFT NIGHT ${i} — BUILD YOUR FORT [RMB] & DEFEND!`,2.6)}else{const t=5+i*2;for(let n=0;n<t;n++)i>=3&&n===t-1?e.push("juggernaut"):i>=2&&n%4===0?e.push("marksman"):n%3===0?e.push("breacher"):e.push("trooper");_t(E.mode==="genshin"?`✨ GENSHIN WAVE ${i} — TRIGGER ELEMENTAL REACTIONS [E] & [Q]!`:i%3===0?`⚠️ WAVE ${i} — HEAVY JUGGERNAUT INBOUND`:`WAVE ${i} — HOSTILES DETECTED`,2.4)}E.pendingSpawns=e,E.spawnTimer=.5}function Fo(){if(E.mode==="tdm"){const i=["BLUE-VANGUARD","BLUE-SNIPER","BLUE-GHOST","BLUE-MEDIC"],e=["RED-VIPER","RED-REAPER","RED-BREACHER","RED-SPECTRE","RED-TITAN"];let t=Je.filter(s=>s.alive&&s.team==="blue").length,n=Je.filter(s=>s.alive&&s.team==="red").length;for(;t<4;)Or(t===1?"marksman":"trooper","blue",i[t%i.length]),t++;for(;n<5;)Or(n===2?"breacher":"trooper","red",e[n%e.length]),n++}else if(E.mode==="ffa"){const i=["APEX-1","NOVA-7","KAZUHA","REYNA","STEVE","PHANTOM","VEX"];let e=Je.filter(t=>t.alive).length;for(;e<7;){const t=["trooper","breacher","marksman"];Or(t[e%t.length],"ffa",i[e%i.length]),e++}}}function zg(){for(const e of Je)e.dispose(sn);Je=[],At.clearAll(),Ze.stopMinecraftMode();for(const e of ht.explosiveBarrels)e.hp=45,e.alive=!0,e.mesh.visible=!0,ht.colliders.includes(e.collider)||ht.colliders.push(e.collider);const i=Wn.currentUser;k.setupMode(E.mode,i?.selectedElement||"pyro",i?.selectedAgent||"jett"),E.mode==="minecraft"?(Ze.startMinecraftMode(),ae.controlsHint.textContent="LMB Fire/Mine · RMB Place Block · 5-0 Select Block · V Creative Fly · ESC Pause"):E.mode==="valorant"?ae.controlsHint.textContent="Q Flash · E Smoke · X Overdrive · F Plant Spike · B Buy Menu · TAB Board":E.mode==="genshin"?ae.controlsHint.textContent="E Elemental Skill · Q Elemental Burst · Hold Space Wind Glider · G Frag":ae.controlsHint.textContent="LMB Fire · RMB Aim · 1-4 Weapons · R Reload · G Frag · TAB Board · ESC Pause",E.hp=100,E.armor=100,E.stamina=100,E.grenades=3,E.wave=1,E.score=0,E.kills=0,E.deaths=0,E.headshots=0,E.shotsFired=0,E.shotsHit=0,E.blocksMined=0,E.blocksPlaced=0,E.reactionsTriggered=0,E.spikesPlanted=0,E.streakCount=0,E.streakTimer=0,E.waveDelayTimer=0,E.cameraShake=0,E.damageFlash=0,E.mcTimeOfDay=.2,K.pos.set(0,0,12),K.vel.set(0,0,0),K.yaw=0,K.pitch=0,K.camRoll=0,K.landDip=0,K.headBob=0,K.onGround=!0,K.crouching=!1,Re.resetAll(),ae.killfeed.innerHTML="",E.mode==="tdm"?(E.pendingSpawns=[],Fo(),_t("🔵 TEAM DEATHMATCH — FIRST SQUAD TO 30 KILLS WINS!",2.8)):E.mode==="ffa"?(E.pendingSpawns=[],Fo(),_t("💀 FREE-FOR-ALL — FIRST TO 20 KILLS WINS!",2.8)):Us(1),qn()}function Gg(i,e){const t=e.x-i.x,n=e.y-i.y,s=e.z-i.z;if(t*t+n*n+s*s<.04)return!0;const r=t!==0?1/t:1e9,a=n!==0?1/n:1e9,o=s!==0?1/s:1e9,l=ht.colliders;for(let c=0;c<l.length;c++){const h=l[c];let d=(h.minX-i.x)*r,f=(h.maxX-i.x)*r,p=d<f?d:f,g=d>f?d:f;d=(h.minY-i.y)*a,f=(h.maxY-i.y)*a;const _=d<f?d:f,m=d>f?d:f;if(p>m||_>g)continue;_>p&&(p=_),m<g&&(g=m),d=(h.minZ-i.z)*o,f=(h.maxZ-i.z)*o;const u=d<f?d:f,b=d>f?d:f;if(!(p>b||u>g)&&(u>p&&(p=u),b<g&&(g=b),g>.01&&p<.98))return!1}return!0}function ps(i,e,t,n="EXPLOSION",s=!1){Lt.playExplosion();const r=K.pos.distanceTo(i);if(r<e*2.5&&(E.cameraShake=Math.max(E.cameraShake,Math.min(.45,(1-r/(e*2.5))*.45))),s&&Ze.active){const a=Ze.destroyBlocksInRadius(i,e*.55);for(const o of a)if(o.entry.typeId==="tnt"){const l=new A(o.entry.x,o.entry.y+.5,o.entry.z);setTimeout(()=>{At.spawnExplosion(l,7.5),ps(l,7.5,160,"TNT CHAIN",!0)},160)}}for(let a=0;a<Je.length;a++){const o=Je[a];if(!o.alive||o.team==="blue")continue;const l=o.root.position.distanceTo(i);if(l<=e){const c=Math.round(t*(1-l/(e*1.15)));si(o.root.position.clone().add(new A(0,1.9,0)),`-${c}`,"#ff9900"),o.takeDamage(c)&&ds(o,n,!1,"player")}}for(let a=0;a<ht.explosiveBarrels.length;a++){const o=ht.explosiveBarrels[a];o.alive&&o.position.distanceTo(i)<e*.85&&_h(o)}if(r<e*.68&&!Ze.creativeFly){const a=Math.round(40*(1-r/(e*.8)));tl(a,i)}}function _h(i){if(!i.alive)return;i.alive=!1,i.mesh.visible=!1;const e=ht.colliders.indexOf(i.collider);e>=0&&ht.colliders.splice(e,1);const t=i.position.clone();At.spawnExplosion(t,8.5),ps(t,8.5,175,"BARREL BLAST",E.mode==="minecraft")}function Bo(i,e,t){if(E.mode!=="genshin"||!i.alive)return t;const n=Eg(i.element,e,t);if(n){if(E.reactionsTriggered++,E.score+=120,i.setElementalAura(null,0),si(i.root.position.clone().add(new A(0,2.35,0)),n.name,n.color,!0),k.spawnNovaRing(i.root.position,new He(n.color).getHex(),n.aoe||5),n.freeze&&i.freeze(n.freeze),n.shred&&(i.armorShredTimer=n.shred),n.aoe>0)for(const s of Je)!s.alive||s===i||s.team==="blue"||s.root.position.distanceTo(i.root.position)<=n.aoe&&s.takeDamage(n.bonusDmg)&&ds(s,n.name,!1,"player");return Math.round(t*n.mult+n.bonusDmg)}return i.setElementalAura(e,8),t}function Hg(i){if(!(E.phase!=="playing"||k.respawnTimer>0)){if(E.mode==="valorant"){if(i==="KeyQ"&&k.qCooldown<=0){k.qCooldown=k.qMaxCd,k.spawnNovaRing(K.pos,16774084,14);let e=0;for(const t of Je)!t.alive||t.team==="blue"||t.root.position.distanceTo(K.pos)<=22&&(t.blind(3.4),e++,si(t.root.position.clone().add(new A(0,2.2,0)),"⚡ BLINDED!","#fde047",!0));_t(`⚡ FLASH RECON — BLINDED ${e} HOSTILE(S)!`,1.6)}else if(i==="KeyE"&&k.eCooldown<=0)k.eCooldown=k.eMaxCd,un.set(0,0,-1).applyQuaternion(dt.quaternion),k.spawnSmokeOrb(dt.position,un),_t("💨 TACTICAL SMOKE DEPLOYED (BLOCKS ENEMY LOS)",1.6);else if(i==="KeyX"&&k.ultPoints>=k.ultMax)k.ultPoints=0,k.overdriveTimer=7,E.hp=Math.min(100,E.hp+35),k.spawnNovaRing(K.pos,16729685,16),_t(`🔥 ULTIMATE: ${k.agent.xName.toUpperCase()} (2× FIRE RATE!)`,2.4);else if(i==="KeyF"){const e=k.plantSpike(K.pos);e&&(E.spikesPlanted++,E.score+=350,k.valCredits+=300,_t(`💣 SPIKE PLANTED AT SITE ${e}! DEFEND FOR 18s!`,2.5))}}if(E.mode==="genshin"){const e=k.element;if(i==="KeyE"&&k.eCooldown<=0){k.eCooldown=k.eMaxCd,k.ultPoints=Math.min(100,k.ultPoints+25),un.set(0,0,-1).applyQuaternion(dt.quaternion);const t=K.pos.clone().addScaledVector(un,6);k.spawnNovaRing(t,e.hexNum,10),Lt.playExplosion(),e.id==="hydro"&&(E.hp=Math.min(100,E.hp+20));for(const n of Je)if(!(!n.alive||n.team==="blue")&&n.root.position.distanceTo(t)<=10.5){const s=Bo(n,e.id,65);si(n.root.position.clone().add(new A(0,2,0)),`-${s}`,e.color,!0),n.takeDamage(s)&&ds(n,`${e.icon} ${e.skill}`,!1,"player")}_t(`${e.icon} ${e.skill.toUpperCase()}!`,1.3)}else if(i==="KeyQ"&&k.ultPoints>=100&&k.qCooldown<=0){k.ultPoints=0,k.qCooldown=k.qMaxCd,k.spawnNovaRing(K.pos,e.hexNum,22),Lt.playExplosion(),E.cameraShake=.28,e.id==="hydro"&&(E.hp=100);for(const t of Je)if(!(!t.alive||t.team==="blue")&&t.root.position.distanceTo(K.pos)<=22){const n=Bo(t,e.id,135);si(t.root.position.clone().add(new A(0,2.1,0)),`-${n}`,e.color,!0),t.takeDamage(n)&&ds(t,`${e.icon} ${e.burst}`,!1,"player")}_t(`✨ ELEMENTAL BURST: ${e.burst.toUpperCase()}!`,2.2)}}}}function ds(i,e,t,n="player"){if(n!=="player"){n.botKills++,No(n.displayName,i.displayName,!1),E.mode==="tdm"&&(n.team==="blue"?k.tdmBlue++:k.tdmRed++,Ns());return}E.kills++,t&&E.headshots++,E.streakCount++,E.streakTimer=4.5;const s=t?75:0,r=E.streakCount>=2?E.streakCount*50:0;if(E.score+=i.def.score+s+r,E.mode==="valorant"?(k.valCredits+=250,k.ultPoints=Math.min(k.ultMax,k.ultPoints+1)):E.mode==="genshin"?k.ultPoints=Math.min(100,k.ultPoints+24):E.mode==="tdm"?(k.tdmBlue++,Ns()):E.mode==="ffa"&&(k.ffaKills++,Ns()),No(Wn.currentUser?.username||"YOU",i.displayName,t),E.streakCount===2?_t("DOUBLE KILL!",1.3):E.streakCount===3?_t("TRIPLE KILL!",1.4):E.streakCount>=4&&_t(`UNSTOPPABLE ×${E.streakCount}!`,1.5),Math.random()<.42){const a=Math.random(),o=a<.4?"medkit":a<.7?"armor":"ammo";At.spawnPickup(o,i.root.position)}}function Ns(){E.mode==="tdm"?k.tdmBlue>=k.tdmTarget?Mi(!0,"🔵 BLUE SQUAD VICTORY!"):k.tdmRed>=k.tdmTarget&&Mi(!1,"🔴 RED SQUAD WINS"):E.mode==="ffa"&&k.ffaKills>=k.ffaTarget&&Mi(!0,"👑 FFA CHAMPION!")}function tl(i,e){if(E.phase!=="playing"||i<=0||k.respawnTimer>0||E.mode==="minecraft"&&Ze.creativeFly)return;Lt.playPlayerHurt();let t=i;if(E.armor>0){const n=Math.min(E.armor,Math.ceil(i*.65));E.armor-=n,t-=n}if(E.hp=Math.max(0,E.hp-t),E.damageFlash=Math.min(1,E.damageFlash+.62),E.cameraShake=Math.max(E.cameraShake,.14),e){const s=-(Math.atan2(e.x-K.pos.x,e.z-K.pos.z)-K.yaw)+Math.PI;ae.dmgDirRing.style.transform=`translate(-50%, -50%) rotate(${s}rad)`,ae.dmgDirRing.style.opacity="1",E.damageDirTimer=.65}if(E.hp<=0)if(E.deaths++,E.mode==="tdm"||E.mode==="ffa")E.mode==="tdm"&&(k.tdmRed++,Ns()),k.respawnTimer=2.6,_t("💀 ELIMINATED — RESPAWNING...",2.4);else if(E.mode==="valorant")if(k.valScoreRed++,k.valScoreRed>=5)Mi(!1,"VALORANT MATCH DEFEAT");else{k.valRound++,k.valCredits+=500,k.resetValorantRound();for(const n of Je)n.dispose(sn);Je=[],E.hp=100,E.armor=50,K.pos.set(0,0,14),Us(k.valRound),_t(`🔴 DEFENDERS WIN ROUND — STARTING ROUND ${k.valRound}`,2.5)}else Mi(!1,"OPERATOR KIA")}function vh(){if(E.phase!=="playing"||Re.isReloading||k.respawnTimer>0)return;const i=performance.now(),e=Re.current,t=e.def,n=k.overdriveTimer>0?t.fireRateMs*.52:t.fireRateMs;if(i-Re.lastFireTime<n)return;if(e.mag<=0){Re.lastFireTime=i,Lt.playEmptyClick(),Re.startReload(()=>Lt.playReload());return}Re.lastFireTime=i,e.mag--,E.shotsFired++,Lt.playShot(t.id),Re.triggerRecoil(),K.pitch=yt.clamp(K.pitch+t.recoilPitch*(Re.isAds?.65:1),-Math.PI/2+.08,Math.PI/2-.08),K.yaw+=(Math.random()-.5)*t.recoilYaw*2,Re.getMuzzleWorldPos(Ki),un.set(0,0,-1).applyQuaternion(dt.quaternion),Ba.set(1,0,0).applyQuaternion(dt.quaternion),Oa.set(0,1,0).applyQuaternion(dt.quaternion),$r.copy(Ki).addScaledVector(un,-.35),At.spawnShellCasing($r,Ba,Oa,un),At.spawnMuzzleSmoke(Ki,un),As.length=0,$e.inRoom&&$e.collectHitMeshes(As);for(let o=0;o<Je.length;o++){const l=Je[o];if(!(!l.alive||l.team==="blue"))for(let c=0;c<l.hitMeshes.length;c++)As.push(l.hitMeshes[c])}for(let o=0;o<ht.shootableMeshes.length;o++){const l=ht.shootableMeshes[o];l.visible&&As.push(l)}const s=Re.isAds?t.adsSpread:t.hipSpread;let r=!1,a=!1;for(let o=0;o<t.pellets;o++){ka.copy(un).addScaledVector(Ba,(Math.random()-.5)*s*2).addScaledVector(Oa,(Math.random()-.5)*s*2).normalize(),Br.set(dt.position,ka),Br.far=t.range;const l=Br.intersectObjects(As,!1);if(l.length>0){const c=l[0];At.spawnTracer(Ki,c.point,!1),o===0&&$e.inRoom&&$e.sendShoot(Ki,c.point);const h=c.object.userData||{},d=!!c.face;if(d&&Zi.copy(c.face.normal).transformDirection(c.object.matrixWorld),h.type==="remotePlayer"&&h.remotePlayer){const f=h.hitbox==="head",p=Math.round(t.damage*(f?t.headshotMult:1));r=!0,f&&(a=!0),At.spawnImpact(c.point,d?Zi:null,!0,f),si(c.point,f?`☠ ${p}`:`${p}`,f?"#ff2a55":"#00e5ff",f),$e.sendHit(h.remotePlayer.id,p,f,t.shortName)}else if(h.type==="enemy"&&h.enemy?.alive){const f=h.hitbox==="head";let p=Math.round(t.damage*(f?t.headshotMult:1));E.mode==="genshin"&&(p=Bo(h.enemy,k.element.id,p)),r=!0,f&&(a=!0),At.spawnImpact(c.point,d?Zi:null,!0,f),si(c.point,f?`☠ ${p}`:`${p}`,f?"#ff2a55":E.mode==="genshin"?k.element.color:"#ffffff",f),h.enemy.takeDamage(p)&&ds(h.enemy,t.shortName,f,"player")}else if(h.type==="voxel"&&Ze.active&&o===0){At.spawnImpact(c.point,d?Zi:null,!1,!1);const f=Ze.breakBlockByKey(h.voxelKey,!0);if(f&&(E.blocksMined++,E.score+=15,$e.inRoom&&$e.sendVoxel("break",f.x,f.y,f.z),f.typeId==="tnt")){const p=new A(f.x,f.y+.5,f.z);At.spawnExplosion(p,8),ps(p,8,175,"MINECRAFT TNT",!0)}}else h.type==="barrel"&&h.barrel?.alive?(At.spawnImpact(c.point,d?Zi:null,!1,!1),h.barrel.hp-=t.damage,h.barrel.hp<=0&&_h(h.barrel)):At.spawnImpact(c.point,d?Zi:null,!1,!1)}else bc.copy(dt.position).addScaledVector(ka,t.range),At.spawnTracer(Ki,bc,!1)}r&&(E.shotsHit++,Lt.playHitmarker(a),ae.hitmarker.classList.add("show"),ae.hitmarker.classList.toggle("crit",a),E.hitmarkerTimer=.14,a&&(ae.hsPopup.classList.add("show"),E.hsPopupTimer=.55)),e.mag===0&&e.reserve>0&&setTimeout(()=>{E.phase==="playing"&&Re.current.mag===0&&Re.startReload(()=>Lt.playReload())},180)}function Vg(i){K.crouching=!!(Wt.KeyC||Wt.ControlLeft);let e=0,t=0;Wt.KeyW&&(t-=1),Wt.KeyS&&(t+=1),Wt.KeyA&&(e-=1),Wt.KeyD&&(e+=1);const n=e,s=e!==0||t!==0,r=!!(Wt.ShiftLeft&&Wt.KeyW&&!K.crouching&&!Re.isAds&&E.stamina>5);r&&s?E.stamina=Math.max(0,E.stamina-22*i):E.stamina=Math.min(100,E.stamina+20*i);const a=E.mode==="genshin"&&k.element.id==="anemo"?1.22:1,o=(K.crouching?4:Re.isAds?4.4:r?10.4:6.9)*a;if(s){const _=1/Math.hypot(e,t);e*=_,t*=_;const m=Math.sin(K.yaw),u=Math.cos(K.yaw);Ga.set(-m*-t+u*e,0,-u*-t-m*e);const b=yt.clamp(K.pos.x+Ga.x*o*i,-Dt+1,Dt-1);Tc(b,K.pos.y,K.pos.z)||(K.pos.x=b);const T=yt.clamp(K.pos.z+Ga.z*o*i,-Dt+1,Dt-1);Tc(K.pos.x,K.pos.y,T)||(K.pos.z=T),K.onGround&&(E.footstepTimer-=i,E.footstepTimer<=0&&(Lt.playFootstep(r),E.footstepTimer=r?.31:K.crouching?.62:.45))}if(E.mode==="minecraft"&&Ze.creativeFly)K.vel.y=0,Wt.Space&&(K.pos.y=Math.min(20,K.pos.y+8.5*i)),(Wt.KeyC||Wt.ControlLeft)&&(K.pos.y=Math.max(0,K.pos.y-8.5*i)),K.onGround=K.pos.y<=.05,k.isGliding=!1;else{Wt.Space&&K.onGround&&(K.vel.y=E.mode==="genshin"?9.4:7.4,K.onGround=!1),k.isGliding=E.mode==="genshin"&&!K.onGround&&K.vel.y<-.5&&!!Wt.Space;const _=k.isGliding?3.5:20,m=K.onGround,u=K.vel.y;K.vel.y-=_*i,k.isGliding&&(K.vel.y=Math.max(K.vel.y,-2.4)),K.pos.y+=K.vel.y*i;const b=Wg(K.pos.x,K.pos.z,K.pos.y);K.pos.y<=b?(K.pos.y=b,K.vel.y=0,K.onGround=!0,k.isGliding=!1,!m&&u<-3.8&&(K.landDip=Math.min(.18,Math.abs(u)*.018),Lt.playLandThud())):K.onGround=!1}const l=K.crouching&&!Ze.creativeFly?1.12:1.72;K.eyeHeight=yt.lerp(K.eyeHeight,l,Math.min(1,i*12)),K.landDip=yt.lerp(K.landDip,0,Math.min(1,i*11)),s&&K.onGround?K.headBob+=i*(r?12.2:K.crouching?5.8:8.8):K.headBob=yt.lerp(K.headBob,0,Math.min(1,i*6));const c=s&&K.onGround?Re.isAds?.006:r?.04:.02:0,h=Math.sin(K.headBob)*c,d=Re.isAds?0:-n*(r?.024:.016);K.camRoll=yt.lerp(K.camRoll,d,Math.min(1,i*9));const f=E.cameraShake>0?(Math.random()-.5)*E.cameraShake:0,p=E.cameraShake>0?(Math.random()-.5)*E.cameraShake:0;E.cameraShake>0&&(E.cameraShake=Math.max(0,E.cameraShake-i*1.4)),dt.position.set(K.pos.x+f,K.pos.y+K.eyeHeight-K.landDip+h+p,K.pos.z),dt.rotation.y=K.yaw,dt.rotation.x=K.pitch,dt.rotation.z=K.camRoll;const g=(Re.isAds?4:r?18:s?12:7)+Math.round(Re.recoilZ*80);return g!==st.spreadPx&&(st.spreadPx=g,ae.crosshair.style.setProperty("--spread",`${g}px`)),{isMoving:s,isSprinting:r&&s,strafeInput:n}}function Wg(i,e,t){let n=0;const s=ht.colliders;for(let r=0;r<s.length;r++){const a=s[r];i+K.radius>a.minX&&i-K.radius<a.maxX&&e+K.radius>a.minZ&&e-K.radius<a.maxZ&&a.maxY<=t+.55&&a.maxY>n&&(n=a.maxY)}return n}function Tc(i,e,t){const n=e+.52,s=e+K.eyeHeight+.1,r=ht.colliders;for(let a=0;a<r.length;a++){const o=r[a];if(!(s<=o.minY||n>=o.maxY)&&i+K.radius>o.minX&&i-K.radius<o.maxX&&t+K.radius>o.minZ&&t-K.radius<o.maxZ)return!0}return!1}const xh=document.getElementById("fullmap-overlay"),wc=document.getElementById("fullmap-canvas"),Ac=wc?wc.getContext("2d"):null;function yh(){if(!Ac)return;const i=440,e=Ac,t=Dt*2+4,n=h=>(h+t*.5)/t*i,s=h=>(h+t*.5)/t*i,r=i/t,a=document.getElementById("fullmap-title");if(a){const h=qr[E.mapId]||qr.compound;a.textContent=`🗺️ ${h.name.toUpperCase()} — FULL TACTICAL MAP`}e.fillStyle=E.mapId==="desert"?"#261f16":E.mapId==="arctic"?"#132230":"#0a111e",e.fillRect(0,0,i,i),e.strokeStyle="rgba(0, 229, 255, 0.12)",e.lineWidth=1;for(let h=1;h<8;h++){const d=i/8*h;e.beginPath(),e.moveTo(d,0),e.lineTo(d,i),e.stroke(),e.beginPath(),e.moveTo(0,d),e.lineTo(i,d),e.stroke()}e.strokeStyle="rgba(0, 229, 255, 0.45)",e.lineWidth=2,e.strokeRect(n(-Dt),s(-Dt),Dt*2*r,Dt*2*r),e.strokeStyle="rgba(250, 204, 21, 0.35)",e.beginPath(),e.arc(n(0),s(0),5.2*r,0,Math.PI*2),e.stroke(),e.fillStyle=E.mapId==="desert"?"rgba(215, 180, 125, 0.45)":E.mapId==="arctic"?"rgba(170, 210, 238, 0.42)":"rgba(130, 158, 192, 0.42)",e.strokeStyle="rgba(255, 255, 255, 0.18)",e.lineWidth=1;for(let h=0;h<ht.colliders.length;h++){const d=ht.colliders[h];if(d.maxY<.7)continue;const f=n(d.minX),p=s(d.minZ),g=(d.maxX-d.minX)*r,_=(d.maxZ-d.minZ)*r;e.fillRect(f,p,g,_),e.strokeRect(f,p,g,_)}if(E.mode==="valorant"&&k.valSites){for(const h of k.valSites){const d=n(h.pos.x),f=s(h.pos.z);e.fillStyle="rgba(250, 204, 21, 0.22)",e.strokeStyle="#facc15",e.lineWidth=2,e.beginPath(),e.arc(d,f,4.5*r,0,Math.PI*2),e.fill(),e.stroke(),e.fillStyle="#fde047",e.font="bold 14px Segoe UI, sans-serif",e.textAlign="center",e.fillText(`SITE ${h.label}`,d,f+5)}e.textAlign="left"}e.fillStyle="#fb923c";for(const h of ht.explosiveBarrels)h.exploded||(e.beginPath(),e.arc(n(h.mesh.position.x),s(h.mesh.position.z),3.2,0,Math.PI*2),e.fill());for(const h of Je)h.alive&&(e.fillStyle=h.team==="blue"?"#38bdf8":h.typeKey==="juggernaut"?"#ff0044":"#ff4d6d",e.beginPath(),e.arc(n(h.root.position.x),s(h.root.position.z),h.typeKey==="juggernaut"?6:4.2,0,Math.PI*2),e.fill());for(const h of $e.remotePlayers.values())e.fillStyle=h.team==="blue"?"#00f0ff":"#fde047",e.beginPath(),e.arc(n(h.root.position.x),s(h.root.position.z),5,0,Math.PI*2),e.fill();const o=n(K.pos.x),l=s(K.pos.z),c=-K.yaw-Math.PI/2;e.fillStyle="rgba(0, 229, 255, 0.24)",e.beginPath(),e.moveTo(o,l),e.arc(o,l,34,c-.55,c+.55),e.closePath(),e.fill(),e.save(),e.translate(o,l),e.rotate(-K.yaw),e.fillStyle="#00f0ff",e.strokeStyle="#ffffff",e.lineWidth=1.6,e.beginPath(),e.moveTo(0,-8),e.lineTo(5.5,6),e.lineTo(0,3),e.lineTo(-5.5,6),e.closePath(),e.fill(),e.stroke(),e.restore()}function Mh(){const i=ae.radarCtx,e=164,t=164,n=82,s=82,r=2.6;i.fillStyle="#060c14",i.fillRect(0,0,e,t),i.strokeStyle="rgba(0, 229, 255, 0.18)",i.lineWidth=1,i.beginPath(),i.arc(n,s,24,0,Math.PI*2),i.moveTo(n+48,s),i.arc(n,s,48,0,Math.PI*2),i.moveTo(n+72,s),i.arc(n,s,72,0,Math.PI*2),i.stroke(),i.save(),i.translate(n,s),i.rotate(K.yaw),i.fillStyle="rgba(120, 145, 175, 0.28)";for(let a=0;a<ht.colliders.length;a++){const o=ht.colliders[a];o.maxY<.8||i.fillRect((o.minX-K.pos.x)*r,(o.minZ-K.pos.z)*r,(o.maxX-o.minX)*r,(o.maxZ-o.minZ)*r)}for(let a=0;a<Je.length;a++){const o=Je[a];o.alive&&(i.fillStyle=o.team==="blue"?"#38bdf8":o.typeKey==="juggernaut"?"#ff0044":"#ff4d6d",i.beginPath(),i.arc((o.root.position.x-K.pos.x)*r,(o.root.position.z-K.pos.z)*r,o.typeKey==="juggernaut"?4.8:3.4,0,Math.PI*2),i.fill())}for(const a of $e.remotePlayers.values())i.fillStyle=a.team==="blue"?"#00f0ff":"#fde047",i.beginPath(),i.arc((a.root.position.x-K.pos.x)*r,(a.root.position.z-K.pos.z)*r,4.2,0,Math.PI*2),i.fill();i.restore(),i.fillStyle="#00f0ff",i.beginPath(),i.moveTo(n,s-6),i.lineTo(n-4.5,s+5),i.lineTo(n+4.5,s+5),i.closePath(),i.fill()}function Ri(i=!1){Lt.init(),i&&zg(),E.phase="playing",ae.menu.classList.remove("visible"),ae.pause.classList.remove("visible"),ae.gameover.classList.remove("visible"),ae.buyOverlay.classList.remove("visible"),ae.hud.classList.remove("hidden"),Ti.requestPointerLock?.(),qn(),Mh()}function Xg(){E.phase==="playing"&&(E.phase="paused",Ai=!1,Re.isAds=!1,ae.pause.classList.add("visible"),qn())}function qg(){E.mode==="valorant"&&(E.phase==="playing"?(E.phase="buymenu",Ai=!1,Re.isAds=!1,document.exitPointerLock?.(),document.getElementById("val-buy-credits").textContent=`${k.valCredits} CR`,ae.buyOverlay.classList.add("visible")):E.phase==="buymenu"&&Ri(!1))}function Sh(){$e.inRoom&&$e.leaveRoom(),Ps=!1,ae.mpChatInput?.classList.add("hidden"),E.phase="menu",Ai=!1,Re.isAds=!1,document.exitPointerLock?.(),ae.hud.classList.add("hidden"),ae.pause.classList.remove("visible"),ae.gameover.classList.remove("visible"),ae.buyOverlay.classList.remove("visible"),E.fullMapOpen=!1,xh?.classList.add("hidden"),Bg.openHub()}function Mi(i=!1,e="MATCH COMPLETE"){E.phase="gameover",Ai=!1,Re.isAds=!1,document.exitPointerLock?.(),ae.hud.classList.add("hidden"),ae.gameover.classList.add("visible");const t=Wn.recordMatchResult({mode:E.mode,won:i,score:E.score,kills:E.kills,deaths:E.deaths,headshots:E.headshots,shotsFired:E.shotsFired,shotsHit:E.shotsHit,wave:E.mode==="valorant"?k.valRound:E.wave,blocksMined:E.blocksMined,blocksPlaced:E.blocksPlaced,reactionsTriggered:E.reactionsTriggered,spikesPlanted:E.spikesPlanted}),n=E.shotsFired>0?Math.round(E.shotsHit/E.shotsFired*100):0;document.getElementById("aar-badge").textContent=`${E.mode.toUpperCase()} · AFTER ACTION REPORT`;const s=document.getElementById("aar-title");s.textContent=e,s.style.color=i?"#4ade80":"#ff3b5c";const r=document.getElementById("aar-rewards");t&&(r.innerHTML=`
      <span>+${t.xpGain} XP</span>
      <span>+${t.creditsGain} CREDITS</span>
      <span>+${t.primosGain} ✨ PRIMOGEMS</span>
      <span>${t.rpGain>=0?"+":""}${t.rpGain} RP (${t.rank.icon} ${t.rank.name})</span>
    `),document.getElementById("aar-score").textContent=E.score.toLocaleString(),document.getElementById("aar-wave").textContent=E.mode==="valorant"?k.valRound:E.wave,document.getElementById("aar-kills").textContent=E.kills,document.getElementById("aar-hs").textContent=E.headshots,document.getElementById("aar-acc").textContent=`${n}%`,document.getElementById("aar-best").textContent=(Wn.currentUser?.modeBest?.[E.mode]||E.score).toLocaleString(),qn()}document.getElementById("btn-resume")?.addEventListener("click",()=>Ri(!1));document.getElementById("btn-restart")?.addEventListener("click",()=>Ri(!0));document.getElementById("btn-play-again")?.addEventListener("click",()=>Ri(!0));document.getElementById("btn-back-hub")?.addEventListener("click",()=>Sh());document.getElementById("btn-aar-hub")?.addEventListener("click",()=>Sh());document.getElementById("btn-close-buy")?.addEventListener("click",()=>Ri(!1));document.querySelectorAll(".buy-item").forEach(i=>{i.addEventListener("click",()=>{const e=i.dataset.buy,n={armor_light:400,armor_heavy:700,med_full:500,ammo_full:350,ult_orb:600}[e]||0;k.valCredits<n||(k.valCredits-=n,e==="armor_light"?E.armor=Math.min(100,E.armor+50):e==="armor_heavy"?E.armor=100:e==="med_full"?E.hp=100:e==="ammo_full"?(Re.refillAmmo(),E.grenades=Math.min(5,E.grenades+2)):e==="ult_orb"&&(k.ultPoints=Math.min(k.ultMax,k.ultPoints+2)),Lt.playPickup(),document.getElementById("val-buy-credits").textContent=`${k.valCredits} CR`,qn())})});document.querySelectorAll(".map-btn").forEach(i=>{i.addEventListener("click",()=>{document.querySelectorAll(".map-btn").forEach(e=>e.classList.remove("active")),i.classList.add("active"),E.mapId=i.dataset.map,ht.setMapTheme(E.mapId)})});document.querySelectorAll(".diff-btn").forEach(i=>{i.addEventListener("click",()=>{document.querySelectorAll(".diff-btn").forEach(e=>e.classList.remove("active")),i.classList.add("active"),E.difficulty=i.dataset.diff})});document.querySelectorAll(".qual-btn").forEach(i=>{i.addEventListener("click",()=>mh(i.dataset.qual))});function Eh(i,e,t,n,s,r){const a=document.getElementById(i),o=document.getElementById(e),l=document.getElementById(t),c=document.getElementById(n);if(!a||!o)return;const h=d=>{a.value=d,o.value=d,l.textContent=r(d),c.textContent=r(d),s(Number(d))};a.addEventListener("input",()=>h(a.value)),o.addEventListener("input",()=>h(o.value))}Eh("sens-slider","pause-sens-slider","sens-val","pause-sens-val",i=>E.sensitivity=i,i=>Number(i).toFixed(1));Eh("vol-slider","pause-vol-slider","vol-val","pause-vol-val",i=>Lt.setVolume(i/100),i=>`${i}%`);document.addEventListener("pointerlockchange",()=>{document.pointerLockElement!==Ti&&E.phase==="playing"&&Xg()});document.addEventListener("mousemove",i=>{if(document.pointerLockElement!==Ti||E.phase!=="playing")return;const e=Re.isAds&&Re.current.def.isSniper?.35:Re.isAds?.65:1,t=.0021*E.sensitivity*e;K.yaw-=i.movementX*t,K.pitch=yt.clamp(K.pitch-i.movementY*t,-Math.PI/2+.08,Math.PI/2-.08),Re.addSway(i.movementX,i.movementY)});document.addEventListener("mousedown",i=>{if(E.phase==="playing"){if(document.pointerLockElement!==Ti){Ti.requestPointerLock?.();return}if(i.button===0)Ai=!0,vh();else if(i.button===2)if(E.mode==="minecraft"&&Ze.lastPlacementTarget){const{x:e,y:t,z:n}=Ze.lastPlacementTarget;Ze.placeBlockAt(e,t,n,Ze.selectedBlock.id,!1)&&(E.blocksPlaced++,E.score+=15,$e.inRoom&&$e.sendVoxel("place",e,t,n,Ze.selectedBlock.id),Lt.playLandThud(),qn())}else Re.isAds=!0}});document.addEventListener("mouseup",i=>{i.button===0&&(Ai=!1),i.button===2&&(Re.isAds=!1)});document.addEventListener("contextmenu",i=>i.preventDefault());document.addEventListener("wheel",i=>{if(E.phase!=="playing")return;const e=i.deltaY>0?1:-1,t=(Re.currentIndex+e+Re.weapons.length)%Re.weapons.length;Re.selectWeapon(t),qn()});document.addEventListener("keydown",i=>{if(Ps){if(i.code==="Enter"){const e=ae.mpChatInput.value.trim();e&&$e.sendChat(e),ae.mpChatInput.value="",ae.mpChatInput.classList.add("hidden"),Ps=!1,Ti.requestPointerLock?.()}else i.code==="Escape"&&(ae.mpChatInput.value="",ae.mpChatInput.classList.add("hidden"),Ps=!1);return}if(i.code==="Tab"&&E.phase==="playing"&&i.preventDefault(),Wt[i.code]=!0,i.code==="KeyT"&&E.phase==="playing"&&$e.inRoom){i.preventDefault(),Ps=!0,document.exitPointerLock?.(),ae.mpChatInput.classList.remove("hidden"),ae.mpChatInput.focus();return}if(i.code==="KeyB"&&(E.phase==="playing"||E.phase==="buymenu")){qg();return}if(E.phase==="playing"){if(i.code==="KeyM"){E.fullMapOpen=!E.fullMapOpen,xh?.classList.toggle("hidden",!E.fullMapOpen),E.fullMapOpen&&yh();return}i.code==="Digit1"?Re.selectWeapon(0):i.code==="Digit2"?Re.selectWeapon(1):i.code==="Digit3"?Re.selectWeapon(2):i.code==="Digit4"?Re.selectWeapon(3):E.mode==="minecraft"&&i.code==="Digit5"?Ze.selectBlock(0):E.mode==="minecraft"&&i.code==="Digit6"?Ze.selectBlock(1):E.mode==="minecraft"&&i.code==="Digit7"?Ze.selectBlock(2):E.mode==="minecraft"&&i.code==="Digit8"?Ze.selectBlock(3):E.mode==="minecraft"&&i.code==="Digit9"?Ze.selectBlock(4):E.mode==="minecraft"&&i.code==="Digit0"?Ze.selectBlock(5):E.mode==="minecraft"&&i.code==="KeyV"?(Ze.creativeFly=!Ze.creativeFly,_t(Ze.creativeFly?"🕊️ CREATIVE FLIGHT & UNLIMITED BLOCKS ON":"⚔️ SURVIVAL MODE ACTIVE",1.8)):i.code==="KeyR"?Re.startReload(()=>Lt.playReload()):i.code==="KeyG"&&E.grenades>0?(E.grenades--,un.set(0,0,-1).applyQuaternion(dt.quaternion),$r.copy(dt.position).addScaledVector(un,.7),At.throwGrenade($r,un),qn()):["KeyQ","KeyE","KeyX","KeyF"].includes(i.code)&&Hg(i.code)}});document.addEventListener("keyup",i=>{Wt[i.code]=!1});window.addEventListener("resize",()=>{dt.aspect=window.innerWidth/window.innerHeight,dt.updateProjectionMatrix(),Vn.setSize(window.innerWidth,window.innerHeight,!1)});let Rc=performance.now(),Ha=0,Va=0;function $g(i,e,t){if(Lt.playEnemyShot(e),i.getMuzzleWorldPos(za),t.isPlayer){const n=Math.max(.16,.48-e*.008),s=Math.random()<n,r=s?.3:2.2;br.set(dt.position.x+(Math.random()-.5)*r,dt.position.y+(Math.random()-.5)*.6,dt.position.z+(Math.random()-.5)*r),i.def.meleeOnly||At.spawnTracer(za,br,!0),s&&tl(i.damage,i.root.position)}else t.unit?.alive&&(br.set(t.pos.x,t.pos.y+1.35,t.pos.z),At.spawnTracer(za,br,i.team!=="blue"),Math.random()<.45&&t.unit.takeDamage(i.damage)&&ds(t.unit,i.displayName,!1,i))}function Yg(i){const e=i.root.position.clone().add(new A(0,1,0));At.spawnExplosion(e,7),ps(e,7,95,"CREEPER BLAST",!0),_t("💥 HISS... CREEPER EXPLODED!",1.5)}function Kg(i){Lt.playPickup(),i==="medkit"?(E.hp=Math.min(E.maxHp,E.hp+35),_t("+35 HP MEDKIT",1.1)):i==="armor"?(E.armor=Math.min(E.maxArmor,E.armor+50),_t("+50 KEVLAR ARMOR",1.1)):(Re.refillAmmo(),E.grenades=Math.min(5,E.grenades+1),_t("+AMMO & FRAG RESUPPLY",1.1))}function Zg(i,e,t){ps(i,e,t,"FRAG GRENADE",E.mode==="minecraft")}function bh(i){requestAnimationFrame(bh);const e=(i-Rc)/1e3;Rc=i;const t=Math.min(.05,Math.max(.001,e));if(E.phase==="menu"){if(Ha+=e,Ha>=.033){Ha=0;const a=i*18e-5;dt.position.set(Math.cos(a)*26,13,Math.sin(a)*26),dt.lookAt(0,2,0),ht.dustPoints&&(ht.dustPoints.rotation.y+=8e-4),Vn.render(sn,dt)}return}if(E.phase!=="playing")return;if(es.tick(e)){const a=es.getTelemetrySummary();if(ae.fps.textContent=`FPS: ${a.fps} (${a.frameMs}ms)`,ae.fps.style.color=a.fps>=55?"#4ade80":a.fps>=35?"#facc15":"#ff4d6d",ae.hwStat){const o=$e.inRoom?` · PING ${$e.pingMs}ms`:"",l=a.heapMb?` · ${a.heapMb}MB`:"";ae.hwStat.textContent=`${a.preset} · DRS ${a.dprPct}% · ${a.drawCalls} DC${l}${o}`}}if($e.update(t,K.pos,K.yaw,K.pitch,Re.currentIndex,E.hp,K.crouching),k.respawnTimer>0)k.respawnTimer-=t,k.respawnTimer<=0&&(k.respawnTimer=0,E.hp=100,E.armor=100,K.pos.copy(gh(!1)),K.pos.y=0,_t("⚡ RESPAWNED — BACK IN ACTION!",1.3));else{Ai&&Re.current.def.auto&&vh();const{isMoving:a,isSprinting:o,strafeInput:l}=Vg(t);Re.update(t,a,o,null,l)}if(ht.dustPoints&&(ht.dustPoints.rotation.y+=t*.016,ht.dustPoints.position.y=Math.sin(i*5e-4)*.35),E.mode==="minecraft"){E.mcTimeOfDay+=t*.06;const a=Math.sin(E.mcTimeOfDay);ht.sun.intensity=1.15+Math.max(0,a)*1.15,Ze.updatePreview(dt,Br,K.pos)}k.update(t,K.pos,a=>{if(At.spawnExplosion(a,16),ps(a,16,400,"SPIKE DETONATION",!1),k.valScoreBlue++,k.valCredits+=700,k.valScoreBlue>=5)Mi(!0,"⚡ VALORANT VICTORY (5 ROUNDS)!");else{k.valRound++,k.resetValorantRound();for(const o of Je)o.dispose(sn);Je=[],Us(k.valRound)}},a=>{Lt.playPickup(),E.score+=300,k.ultPoints=Math.min(100,k.ultPoints+35),Wn.currentUser&&(Wn.currentUser.primogems+=40),si(a,"+40 ✨ PRIMOGEMS!","#facc15",!0),_t("✨ ELEMENTAL CHEST OPENED (+40 PRIMOGEMS!)",1.8)});const n=!$e.inRoom||$e.fillBots,s=es.config.maxEnemies||7;if(n)if(E.mode==="tdm"||E.mode==="ffa")Fo();else if(E.pendingSpawns.length>0){E.spawnTimer-=t;let a=0;for(let o=0;o<Je.length;o++)Je[o].alive&&a++;if(E.spawnTimer<=0&&a<s){const o=E.pendingSpawns.shift();Or(o,"red"),E.spawnTimer=Math.max(.75,2-E.wave*.1)}}else{let a=!1;for(let o=0;o<Je.length;o++)if(Je[o].alive&&Je[o].team!=="blue"){a=!0;break}a||(E.waveDelayTimer+=t,E.waveDelayTimer>=2.6&&(E.waveDelayTimer=0,E.mode==="valorant"?(k.valScoreBlue++,k.valCredits+=650,k.valScoreBlue>=5?Mi(!0,"⚡ VALORANT VICTORY (5 ROUNDS)!"):(k.valRound++,k.resetValorantRound(),E.hp=100,Re.refillAmmo(),Us(k.valRound))):(E.grenades=Math.min(5,E.grenades+1),E.armor=Math.min(E.maxArmor,E.armor+25),Re.refillAmmo(),Us(E.wave+1))))}const r={playerAlive:k.respawnTimer<=0,allUnits:E.mode==="tdm"||E.mode==="ffa"?Je:null,smokeZones:k.smokeZones.length>0?k.smokeZones:null,onCreeperExplode:Yg};for(let a=Je.length-1;a>=0;a--){const o=Je[a];o.update(t,K.pos,dt.position,ht.colliders,Gg,$g,r)||(o.dispose(sn),Je.splice(a,1))}At.update(t,ht.colliders,K.pos,Zg,Kg),E.streakTimer>0&&(E.streakTimer-=t,E.streakTimer<=0&&(E.streakCount=0)),E.hitmarkerTimer>0&&(E.hitmarkerTimer-=t,E.hitmarkerTimer<=0&&ae.hitmarker.classList.remove("show")),E.hsPopupTimer>0&&(E.hsPopupTimer-=t,E.hsPopupTimer<=0&&ae.hsPopup.classList.remove("show")),E.bannerTimer>0&&(E.bannerTimer-=t,E.bannerTimer<=0&&ae.banner.classList.remove("show")),E.damageFlash>0&&(E.damageFlash=Math.max(0,E.damageFlash-t*2.2),ae.dmgVig.style.opacity=String(E.damageFlash*.85)),E.damageDirTimer>0&&(E.damageDirTimer-=t,E.damageDirTimer<=0&&(ae.dmgDirRing.style.opacity="0")),Va+=t,Va>=(es.config.radarInterval||.08)&&(Va=0,Mh(),E.fullMapOpen&&yh(),Og()),qn(),Vn.render(sn,dt)}requestAnimationFrame(bh);
