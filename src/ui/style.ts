export const CSS = `
#ui{--bg:rgba(32,35,38,.96);--bg2:#2b2f33;--line:#3c4146;--fg:#e9ebed;--dim:#a3abb2;--hi:#8fbcf5;font-size:14px;line-height:1.6;color:var(--fg)}
#ui *{box-sizing:border-box}:where(#ui) button,:where(#ui) input,:where(#ui) select{font:inherit;color:inherit}
:where(#ui) button{background:none;border:0;padding:0;cursor:pointer}#ui button:disabled,#ui .off{opacity:.45;cursor:default}
#ui :focus-visible{outline:2px solid var(--hi);outline-offset:1px}
.ic{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;display:block}
.pane{position:absolute;background:var(--bg);border-radius:10px;box-shadow:0 2px 14px rgba(0,0,0,.42);overflow:hidden}
.rail,.time,.nav{user-select:none}.rail{left:14px;top:14px;width:52px;padding:5px 0;display:flex;flex-direction:column;align-items:center;gap:2px}
.rail button{width:42px;height:42px;border-radius:8px;display:grid;place-items:center;position:relative;color:#cfd4d8}.rail button:hover{background:var(--bg2)}.rail button.on{background:#35506f;color:#fff}
.rail button::after{content:attr(data-tip);position:absolute;left:52px;top:7px;padding:2px 9px;border-radius:6px;background:#111416;color:#fff;font-size:13px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .12s .25s}.rail button:hover::after{opacity:1}.rail.open button::after{display:none}.rail{overflow:visible}
.rail hr{width:26px;border:0;border-top:1px solid var(--line);margin:3px 0}
.side{left:78px;top:14px;width:320px;max-height:calc(100% - 130px);display:flex;flex-direction:column}
.search{left:50%;top:14px;width:min(440px,calc(100% - 560px));min-width:280px;transform:translateX(-50%)}
.search form{display:flex;align-items:center;height:46px;padding:0 12px;gap:10px;color:var(--dim)}.search input{flex:1;min-width:0;background:none;border:0;color:var(--fg);font-size:15px}.search input::placeholder{color:#8b949b}
.res{max-height:min(460px,60vh);overflow:auto;border-top:1px solid var(--line);padding:5px 0}.res:empty{display:none}
.res button{display:flex;width:100%;text-align:left;padding:6px 14px;gap:10px;align-items:baseline}.res button.on,.res button:hover{background:var(--bg2)}.res b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto}.res small{color:var(--dim);margin-left:auto;white-space:nowrap}.res i{font-style:normal;color:var(--dim);font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hd{display:flex;align-items:flex-start;gap:8px;padding:13px 12px 9px 16px}.hd h2{margin:0;font-size:19px;line-height:1.35;flex:1;font-weight:600}.hd .x{width:30px;height:30px;border-radius:7px;display:grid;place-items:center;color:var(--dim);flex:none}.hd .x:hover{background:var(--bg2);color:#fff}
.bd{overflow:auto;padding:0 16px 16px;scrollbar-width:thin;scrollbar-color:#555c62 transparent}.bd h3{font-size:13px;color:var(--dim);font-weight:600;margin:17px 0 5px}.bd p{margin:5px 0}
.card{right:14px;top:14px;width:372px;max-height:calc(100% - 166px);display:flex;flex-direction:column}
.sub{color:var(--dim);font-size:13px;padding:0 16px 8px}.sub button{color:var(--hi)}
.acts{display:flex;gap:8px;padding:2px 16px 10px;flex-wrap:wrap}.btn{height:32px;padding:0 13px;border-radius:16px;border:1px solid #4b5259;display:inline-flex;align-items:center;gap:6px;font-size:13px}.btn:hover:not(:disabled){background:var(--bg2)}.btn .ic{width:17px;height:17px}.btn.pri{background:#3a6ea8;border-color:#3a6ea8;color:#fff}.btn.pri:hover{background:#4a80bd}
.fact{margin:6px 0;padding-right:2px}.fact.later{color:#9ba3a9}.ch{color:var(--hi);font-size:12.5px;margin-left:6px;white-space:nowrap}.ch:hover{text-decoration:underline}.tag{font-size:12px;color:#d9b979;margin-left:5px}.q{border-left:3px solid #4d6f95;padding:3px 0 3px 10px;margin:5px 0 9px;color:#c9d0d6;font-size:13.5px}
.links{display:flex;flex-wrap:wrap;gap:6px}.links button{padding:2px 10px;border-radius:13px;background:var(--bg2);font-size:13px}.links button:hover{background:#3b4147}
.own{display:flex;align-items:center;gap:8px}.sw{width:12px;height:12px;border-radius:3px;flex:none;display:inline-block}
.more{color:var(--hi);font-size:13px}
.time{left:50%;bottom:14px;transform:translateX(-50%);width:min(980px,calc(100% - 330px));padding:8px 14px 9px;overflow:visible}
.time .row{display:flex;align-items:center;gap:8px;height:28px}.time .now{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.time .now b{font-weight:600}.time .now span{color:var(--dim);margin-left:8px;font-size:13px}
.time .st{width:28px;height:28px;border-radius:7px;display:grid;place-items:center}.time .st:hover{background:var(--bg2)}.time .st .ic{width:18px;height:18px}.time input{width:62px;height:27px;border-radius:6px;border:1px solid #4b5259;background:#1b1e20;text-align:center;font-size:13px;appearance:textfield}
.track{position:relative;height:30px;margin-top:3px;display:flex;gap:2px;cursor:pointer;touch-action:none;}#ui .search input:focus-visible{outline:none}.era{background:#3a4046;position:relative;font-size:12px;color:#c3cad0;overflow:hidden;display:flex;align-items:center;justify-content:center;white-space:nowrap;border-radius:3px}.era.on{background:#4a5e76;color:#fff}.era:first-child{border-radius:7px 3px 3px 7px}.era:last-of-type{border-radius:3px 7px 7px 3px}
.knob{position:absolute;top:-4px;bottom:-4px;width:4px;margin-left:-2px;border-radius:2px;background:#fff;box-shadow:0 0 0 1.5px rgba(0,0,0,.5);pointer-events:none}
.nav{right:14px;bottom:14px;width:44px;padding:4px;display:flex;flex-direction:column;gap:2px}.nav button{width:36px;height:36px;border-radius:7px;display:grid;place-items:center}.nav button:hover{background:var(--bg2)}.nav .north .ic{fill:#e06a5a;stroke:#e06a5a}
.scale{position:absolute;pointer-events:none;right:70px;bottom:14px;text-align:right;font-size:12.5px;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000;pointer-events:none;white-space:nowrap}.scale div{border:1.5px solid #fff;border-top:0;height:6px;margin:3px 0 0 auto;filter:drop-shadow(0 0 1.5px #000)}
.set{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:38px}.set>span{flex:none}.set small{display:block;color:var(--dim);font-size:12.5px;line-height:1.4}
.sw2{appearance:none;width:38px;height:22px;border-radius:11px;background:#50575d;position:relative;cursor:pointer;margin:0;flex:none;transition:background .15s}.sw2::after{content:'';position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:left .15s}.sw2:checked{background:#4c8bd6}.sw2:checked::after{left:19px}
.seg{display:inline-flex;border:1px solid #4b5259;border-radius:8px;overflow:hidden}.seg button{padding:3px 11px;font-size:13px}.seg button+button{border-left:1px solid #4b5259}.seg button.on{background:#3a6ea8;color:#fff}
#ui input[type=range]{width:100%;accent-color:#6ea5e8;height:20px}
.legend{display:grid;grid-template-columns:1fr 1fr;gap:3px 10px;font-size:13px}
.note{color:var(--dim);font-size:13px}.kv{display:grid;grid-template-columns:1fr auto;gap:2px 12px;font-size:13px}.kv b{font-weight:500;font-variant-numeric:tabular-nums}
.gi{display:block;width:100%;text-align:left;padding:6px 0;border-bottom:1px solid #353a3f}.gi small{display:block;color:var(--dim)}
.reader{left:50%;top:14px;bottom:110px;transform:translateX(-50%);width:min(820px,calc(100% - 180px));display:flex;flex-direction:column;background:#23262a;z-index:3}.reader .bd{padding:4px 8% 40px;font-size:var(--rs,17px);line-height:1.95}.reader .bd p{text-indent:2em;margin:.55em 0}.reader mark{background:#6b5a24;color:inherit;border-radius:2px}.reader .bar{display:flex;gap:8px;padding:0 16px 10px;align-items:center;flex-wrap:wrap;border-bottom:1px solid var(--line)}.reader .bar input{height:32px;border-radius:7px;border:1px solid #4b5259;background:#1b1e20;padding:0 10px;font-size:13px}
.reader .hit{display:block;width:100%;text-align:left;text-indent:0;padding:7px 0;border-bottom:1px solid var(--line);font-size:14px;line-height:1.6}
.toast{position:absolute;pointer-events:none;left:50%;bottom:118px;transform:translateX(-50%);background:#111416;padding:8px 16px;border-radius:8px;opacity:0;transition:opacity .2s;pointer-events:none}.toast.on{opacity:1}
#ui .scale,#ui .toast{pointer-events:none}
#ui.bare>*:not(.atlas-labels):not(.toast){visibility:hidden}#ui.bare.nolabel>.atlas-labels{visibility:hidden}
@media(max-width:1180px){.search{left:78px;transform:none;width:300px}.side{top:70px;max-height:calc(100% - 190px)}.card{width:330px}.time{left:14px;transform:none;width:calc(100% - 260px)}}
`;
