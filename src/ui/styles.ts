export const CSS = `    #bbFab{position:fixed;width:56px;height:56px;border-radius:50%;border:none;padding:0;
      cursor:grab;background:linear-gradient(135deg,#fb7299,#ff6699);color:#fff;
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 6px 20px rgba(255,102,153,.45);z-index:2147483647;
      transition:transform .15s ease,box-shadow .15s ease;touch-action:none;user-select:none;
      font:14px/1 -apple-system,"Segoe UI",sans-serif}
    #bbFab:hover{transform:scale(1.07);box-shadow:0 8px 26px rgba(255,102,153,.6)}
    #bbFab.dragging{transform:scale(1.04);cursor:grabbing}
    #bbFab svg{pointer-events:none;display:block}
    #bbModal{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;
      align-items:center;justify-content:center;padding:16px;z-index:2147483647}
    #bbModal[hidden]{display:none}
    #bbCard{width:380px;max-width:100%;max-height:86vh;overflow:auto;background:#fff;color:#222;
      border-radius:14px;padding:16px 18px;box-shadow:0 18px 50px rgba(0,0,0,.35);
      font:13px/1.55 -apple-system,"Segoe UI",sans-serif}
    #bbCard b{font-size:13.5px}
    .bbHead{display:flex;align-items:center;justify-content:space-between;margin-bottom:2px}
    #bbClose{border:none;background:transparent;font:18px/1 -apple-system,"Segoe UI",sans-serif;
      color:#aaa;cursor:pointer;padding:2px 6px;border-radius:6px}
    #bbClose:hover{background:#f1f3f5;color:#333}
    #bbTitle{font-size:12px;color:#888;margin:6px 0 10px;word-break:break-all;line-height:1.5}
    #bbOpts:empty{display:none}
    #bbOpts{margin-bottom:10px}
    .bbRange{display:flex;align-items:center;gap:6px;font-size:12px;color:#666;margin:2px 0 8px 22px}
    .bbRange input{width:56px;padding:2px 6px;border:1px solid #ced4da;border-radius:6px;font-size:12px}
    #bbBtns{display:flex;gap:8px;flex-wrap:wrap}
    #bbBtns button{cursor:pointer;font:13px/1 -apple-system,"Segoe UI",sans-serif;
      border-radius:20px;padding:10px 14px;border:1px solid transparent;
      background:#0d6efd;color:#fff;box-shadow:0 4px 14px rgba(13,110,253,.32)}
    #bbBtns button.alt{background:#fff;color:#0d6efd;border-color:#0d6efd;box-shadow:none}
    #bbBtns button.ghost{background:#fff;color:#495057;border-color:#ced4da;box-shadow:none}
    #bbBtns button.stop{background:#dc3545;box-shadow:none;display:none}
    #bbBtns button:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
    #bbBar{height:8px;background:#e9ecef;border-radius:4px;overflow:hidden;margin:10px 0 8px}
    #bbBar>i{display:block;height:100%;width:0;background:#0d6efd;transition:width .25s}
    #bbMsg{font-size:12px;color:#666;word-break:break-all;min-height:20px;line-height:1.5}
    .bbGroup{margin:8px 0}
    .bbLabel{font-size:12px;color:#888;margin-bottom:3px}
    .bbOpt{display:flex;align-items:center;gap:6px;font-size:12.5px;color:#333;margin:4px 0;cursor:pointer}
    .bbOpt input[type=radio]{margin:0}
    .bbOpt input[type=number]{width:52px;padding:2px 6px;border:1px solid #ced4da;border-radius:6px;font-size:12px}
    .bbWarn{background:#fff8e1;border:1px solid #f0c36d;color:#8a6d1a;border-radius:8px;
      padding:8px 10px;font-size:12px;line-height:1.45;margin:2px 0 6px}
    #bbPickDir{width:100%;padding:9px 12px;border-radius:8px;border:1px solid #ff6699;
      background:#fff0f5;color:#d6336c;font-size:13px;font-weight:700;cursor:pointer}
    #bbPickDir:hover{background:#ffe3ec}
    .bbDirTip{font-size:11.5px;color:#888;margin:4px 0 2px;word-break:break-all}
    .bbSel{width:100%;padding:7px 10px;border:1px solid #ced4da;border-radius:8px;
      font-size:13px;background:#fff;color:#333;cursor:pointer}`;
