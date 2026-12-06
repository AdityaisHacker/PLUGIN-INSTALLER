/**
 * Client half: Persona Switcher & Model Reasoning Effort Control in Chat Composer Toolbar.
 *
 * Mounts:
 *  - `conversation.input.left`: Compact Persona trigger pill beside Full access.
 *  - `conversation.input.right`: Compact Reasoning Effort pill (Low / Mid / High / Max) beside Model select.
 *  - `shell.overlay`: Modal to customize persona system prompts.
 *
 * @module @local/persona-switcher/client
 */
window.__ModuleLoader__.load({
  id: '@local/persona-switcher',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'personaSwitcher'
    const SLOT_INPUT_LEFT_ID = 'persona-switcher.input'
    const SLOT_INPUT_RIGHT_ID = 'reasoning-effort.input'
    const SLOT_MODAL_ID = 'persona-switcher.modal'
    const STYLE_ID = '@local/persona-switcher/styles'

    const EN = {
      title: 'Persona',
      modeLabel: 'Persona',
      switched: 'Active',
      editTitle: 'Customize Persona Prompts',
      editPrompts: 'Customize Prompts...',
      addMode: '+ New Mode',
      reset: 'Reset Defaults',
      save: 'Save & Apply',
      cancel: 'Cancel',
      deleteMode: 'Delete',
      nameLabel: 'Mode Name',
      descLabel: 'Short Hint',
      iconLabel: 'Icon',
      colorLabel: 'Accent',
      promptLabel: 'System Prompt Override',
      promptPlaceholder: 'Enter custom instructions for this mode (leave blank for stock behavior)...',
      cycleHint: 'Click icon to quick-cycle, or click text to pick mode',
      customizeHint: 'Edit system prompts & custom modes',
    }

    const COLOR_SWATCHES = [
      '#60a5fa', // Blue (Default)
      '#c084fc', // Violet (Reverse Eng)
      '#34d399', // Emerald (Full-Stack)
      '#fb923c', // Amber (Bug Fixer)
      '#22d3ee', // Cyan
      '#f472b6', // Rose
      '#facc15', // Gold
      '#f87171', // Red
    ]

    const FALLBACK_MODES = [
      { id: 'balanced', name: 'Default', shortDesc: 'Balanced stock coding & assistant mode', icon: 'sparkles', color: '#60a5fa', builtin: true, prompt: '' },
      { id: 'reverse-eng', name: 'Reverse Eng', shortDesc: 'Binary, ASAR, IPC & minified reversing', icon: 'cpu', color: '#c084fc', builtin: true, prompt: '' },
      { id: 'fullstack', name: 'Full-Stack', shortDesc: 'End-to-end UI, API & DB architecture', icon: 'layers', color: '#34d399', builtin: true, prompt: '' },
      { id: 'bug-fixer', name: 'Bug Fixer', shortDesc: 'Rapid root-cause triage & surgical fix', icon: 'zap', color: '#fb923c', builtin: true, prompt: '' },
    ]

    // Reasoning Effort Tier Definitions
    const EFFORT_CONFIGS = {
      off: {
        id: 'off',
        label: 'Effort: Off',
        shortName: 'Off',
        desc: 'Direct responses, zero reasoning latency',
        icon: 'circle-off',
        color: '#94a3b8',
        wire: null,
      },
      low: {
        id: 'low',
        label: 'Effort: Low',
        shortName: 'Low',
        desc: 'Lightweight thinking, fast answers',
        icon: 'brain',
        color: '#34d399',
        wire: 'low',
      },
      medium: {
        id: 'medium',
        label: 'Effort: Mid',
        shortName: 'Medium',
        desc: 'Balanced reasoning (Recommended)',
        icon: 'brain',
        color: '#fbbf24',
        wire: 'medium',
      },
      high: {
        id: 'high',
        label: 'Effort: High',
        shortName: 'High',
        desc: 'Deep multi-step reasoning for bugs & logic',
        icon: 'brain',
        color: '#a855f7',
        wire: 'high',
      },
      xhigh: {
        id: 'xhigh',
        label: 'Effort: Extra High',
        shortName: 'Extra High',
        desc: 'Intense reasoning for complex architectures',
        icon: 'zap',
        color: '#ec4899',
        wire: 'high',
      },
      max: {
        id: 'max',
        label: 'Effort: Max',
        shortName: 'Max',
        desc: 'Maximum thinking budget for hard problems',
        icon: 'sparkles',
        color: '#f87171',
        wire: 'max',
      },
    }

    const EFFORT_CYCLE_ORDER = ['low', 'medium', 'high', 'max', 'off']

    function injectStyles() {
      if (typeof document === 'undefined') return
      if (document.querySelector(`style[data-plugin-css="${STYLE_ID}"]`)) return
      const tag = document.createElement('style')
      tag.dataset.plugin = '@local/persona-switcher'
      tag.dataset.pluginCss = STYLE_ID
      tag.textContent = `
        /* Compact Persona Trigger inside Composer Tool Row */
        .ps-input-wrap {
          position: relative;
          display: inline-flex;
          align-items: center;
          user-select: none;
          font-family: inherit;
        }

        .ps-trigger {
          height: 28px;
          min-width: 0;
          max-width: 220px;
          padding: 0 6px 0 8px;
          border-radius: 6px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.035);
          color: #e2e8f0;
          cursor: pointer;
          outline: none;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 12.5px;
          font-weight: 500;
          line-height: 20px;
          transition: all 0.14s ease;
        }

        .ps-trigger:hover {
          background: rgba(255, 255, 255, 0.08);
          border-color: rgba(255, 255, 255, 0.16);
          color: #ffffff;
        }

        .ps-trigger.open {
          background: rgba(255, 255, 255, 0.09);
          border-color: rgba(255, 255, 255, 0.22);
          color: #ffffff;
        }

        .ps-trigger-icon-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 2px;
          border-radius: 4px;
          transition: transform 0.14s ease, background-color 0.14s ease;
        }
        .ps-trigger-icon-btn:hover {
          background: rgba(255, 255, 255, 0.12);
          transform: scale(1.15);
        }

        .ps-trigger-label {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          min-width: 0;
        }

        .ps-trigger-chevron {
          color: #71717a;
          display: inline-flex;
          align-items: center;
          margin-left: 2px;
        }

        /* Compact Sleek Popover */
        .ps-popover {
          position: absolute;
          bottom: calc(100% + 8px);
          left: 0;
          width: 260px;
          background: #18181b;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 10px;
          box-shadow: 0 16px 36px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(0, 0, 0, 0.4);
          padding: 6px;
          z-index: 9999;
          display: flex;
          flex-direction: column;
          gap: 2px;
          backdrop-filter: blur(16px);
          animation: ps-pop-fade 0.14s cubic-bezier(0.16, 1, 0.3, 1);
        }

        @keyframes ps-pop-fade {
          from { opacity: 0; transform: translateY(4px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        .ps-popover-head {
          padding: 6px 8px 6px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
          margin-bottom: 4px;
        }
        .ps-popover-title {
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #a1a1aa;
        }
        .ps-popover-hint {
          font-size: 10px;
          color: #71717a;
        }

        .ps-popover-list {
          display: flex;
          flex-direction: column;
          gap: 2px;
          max-height: 280px;
          overflow-y: auto;
        }

        .ps-popover-item {
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          padding: 7px 8px;
          border-radius: 6px;
          border: 1px solid transparent;
          background: transparent;
          color: #d4d4d8;
          font-family: inherit;
          font-size: 12.5px;
          cursor: pointer;
          text-align: left;
          outline: none;
          transition: all 0.12s ease;
        }

        .ps-popover-item:hover {
          background: rgba(255, 255, 255, 0.06);
          color: #ffffff;
        }

        .ps-popover-item.active {
          background: rgba(255, 255, 255, 0.09);
          border-color: rgba(255, 255, 255, 0.14);
          color: #ffffff;
        }

        .ps-item-icon {
          flex-shrink: 0;
          width: 18px;
          height: 18px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .ps-item-text {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
        }

        .ps-item-name {
          font-weight: 500;
          line-height: 16px;
        }

        .ps-item-desc {
          font-size: 11px;
          color: #71717a;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          line-height: 14px;
        }

        .ps-item-check {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          flex-shrink: 0;
          box-shadow: 0 0 6px currentColor;
        }

        .ps-popover-divider {
          height: 1px;
          background: rgba(255, 255, 255, 0.06);
          margin: 4px 0;
        }

        .ps-popover-foot-btn {
          display: flex;
          align-items: center;
          gap: 6px;
          width: 100%;
          padding: 6px 8px;
          border-radius: 6px;
          border: none;
          background: transparent;
          color: #a1a1aa;
          font-family: inherit;
          font-size: 11.5px;
          cursor: pointer;
          outline: none;
          transition: background 0.12s ease, color 0.12s ease;
        }
        .ps-popover-foot-btn:hover {
          background: rgba(255, 255, 255, 0.05);
          color: #e4e4e7;
        }

        /* ── Reasoning Effort Switcher in Chat Composer Toolbar ── */
        .re-input-wrap {
          position: relative;
          display: inline-flex;
          align-items: center;
          user-select: none;
          font-family: inherit;
          margin-right: 6px;
        }

        .re-trigger {
          height: 28px;
          min-width: 0;
          max-width: 170px;
          padding: 0 6px 0 8px;
          border-radius: 6px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.035);
          color: #e2e8f0;
          cursor: pointer;
          outline: none;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 12px;
          font-weight: 500;
          line-height: 20px;
          transition: all 0.14s ease;
        }

        .re-trigger:hover {
          background: rgba(255, 255, 255, 0.08);
          border-color: rgba(255, 255, 255, 0.16);
          color: #ffffff;
        }

        .re-trigger.open {
          background: rgba(255, 255, 255, 0.09);
          border-color: rgba(255, 255, 255, 0.22);
          color: #ffffff;
        }

        .re-trigger-icon-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 2px;
          border-radius: 4px;
          transition: transform 0.14s ease, background-color 0.14s ease;
        }
        .re-trigger-icon-btn:hover {
          background: rgba(255, 255, 255, 0.12);
          transform: scale(1.18);
        }

        .re-trigger-label {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          font-size: 12px;
        }

        .re-trigger-chevron {
          color: #71717a;
          display: inline-flex;
          align-items: center;
          margin-left: 1px;
        }

        .re-popover {
          position: absolute;
          bottom: calc(100% + 8px);
          right: 0;
          width: 260px;
          background: #18181b;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 10px;
          box-shadow: 0 16px 36px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(0, 0, 0, 0.4);
          padding: 6px;
          z-index: 9999;
          display: flex;
          flex-direction: column;
          gap: 2px;
          backdrop-filter: blur(16px);
          animation: re-pop-fade 0.14s cubic-bezier(0.16, 1, 0.3, 1);
        }

        @keyframes re-pop-fade {
          from { opacity: 0; transform: translateY(4px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        .re-popover-head {
          padding: 6px 8px 6px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1px solid rgba(255, 255, 255, 0.06);
          margin-bottom: 4px;
        }
        .re-popover-title {
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #a1a1aa;
        }
        .re-popover-hint {
          font-size: 10px;
          color: #71717a;
        }

        .re-popover-item {
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          padding: 6px 8px;
          border-radius: 6px;
          border: 1px solid transparent;
          background: transparent;
          color: #d4d4d8;
          font-family: inherit;
          font-size: 12px;
          cursor: pointer;
          text-align: left;
          outline: none;
          transition: all 0.12s ease;
        }
        .re-popover-item:hover {
          background: rgba(255, 255, 255, 0.06);
          color: #ffffff;
        }
        .re-popover-item.active {
          background: rgba(255, 255, 255, 0.09);
          border-color: rgba(255, 255, 255, 0.14);
          color: #ffffff;
        }

        .re-item-icon {
          flex-shrink: 0;
          width: 18px;
          height: 18px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .re-item-text {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
        }
        .re-item-name {
          font-weight: 500;
          line-height: 15px;
        }
        .re-item-desc {
          font-size: 10.5px;
          color: #71717a;
          line-height: 13px;
        }
        .re-item-check {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          flex-shrink: 0;
          box-shadow: 0 0 6px currentColor;
        }

        /* ── Modal Styles ── */
        .ps-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.72);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 10000;
          animation: ps-modal-bg 0.18s ease;
        }
        @keyframes ps-modal-bg {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .ps-modal {
          width: 90vw;
          max-width: 760px;
          height: 80vh;
          max-height: 620px;
          background: #121316;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 14px;
          box-shadow: 0 25px 60px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.04);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          color: #e4e4e7;
          font-family: inherit;
        }
        .ps-modal-head {
          padding: 14px 18px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: rgba(255, 255, 255, 0.02);
        }
        .ps-modal-title {
          font-size: 15px;
          font-weight: 600;
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0;
        }
        .ps-modal-body {
          flex: 1;
          min-height: 0;
          display: grid;
          grid-template-columns: 210px minmax(0, 1fr);
        }
        .ps-modal-list {
          border-right: 1px solid rgba(255, 255, 255, 0.07);
          padding: 12px 10px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          overflow-y: auto;
          background: rgba(0, 0, 0, 0.18);
        }
        .ps-list-item {
          display: flex;
          align-items: center;
          gap: 8px;
          width: 100%;
          padding: 8px 10px;
          border-radius: 8px;
          border: 1px solid transparent;
          background: transparent;
          color: #a3aab8;
          font: inherit;
          font-size: 12.5px;
          font-weight: 500;
          cursor: pointer;
          text-align: left;
        }
        .ps-list-item:hover {
          background: rgba(255, 255, 255, 0.05);
          color: #f1f5f9;
        }
        .ps-list-item.selected {
          background: rgba(255, 255, 255, 0.08);
          border-color: rgba(255, 255, 255, 0.12);
          color: #ffffff;
        }
        .ps-modal-editor {
          padding: 16px 18px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          overflow-y: auto;
        }
        .ps-field-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }
        .ps-field {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        .ps-field label {
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #94a3b8;
        }
        .ps-input, .ps-textarea {
          width: 100%;
          background: rgba(0, 0, 0, 0.35);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 7px;
          padding: 8px 10px;
          color: #f1f5f9;
          font: inherit;
          font-size: 12.5px;
          outline: none;
          box-sizing: border-box;
        }
        .ps-input:focus, .ps-textarea:focus {
          border-color: #a855f7;
          box-shadow: 0 0 0 2px rgba(168, 85, 247, 0.2);
        }
        .ps-textarea {
          resize: vertical;
          min-height: 160px;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 12px;
          line-height: 1.5;
        }
        .ps-swatches {
          display: flex;
          gap: 6px;
          flex-wrap: wrap;
        }
        .ps-swatch {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          border: 2px solid transparent;
          cursor: pointer;
        }
        .ps-swatch.active {
          border-color: #ffffff;
          transform: scale(1.15);
        }
        .ps-icon-picker {
          display: flex;
          gap: 6px;
        }
        .ps-icon-opt {
          padding: 5px 8px;
          border-radius: 6px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.03);
          cursor: pointer;
          color: #94a3b8;
        }
        .ps-icon-opt.active {
          background: rgba(255, 255, 255, 0.12);
          border-color: rgba(255, 255, 255, 0.24);
          color: #ffffff;
        }
        .ps-modal-foot {
          padding: 12px 18px;
          border-top: 1px solid rgba(255, 255, 255, 0.08);
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: rgba(255, 255, 255, 0.02);
        }
        .ps-btn-ui {
          padding: 6px 14px;
          border-radius: 7px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: rgba(255, 255, 255, 0.05);
          color: #e4e4e7;
          font: inherit;
          font-size: 12px;
          font-weight: 500;
          cursor: pointer;
        }
        .ps-btn-ui:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.1);
        }
        .ps-btn-ui.primary {
          background: #7c3aed;
          border-color: #8b5cf6;
          color: #ffffff;
        }
        .ps-btn-ui.primary:hover:not(:disabled) {
          background: #6d28d9;
        }
        .ps-btn-ui.danger {
          background: rgba(239, 68, 68, 0.15);
          border-color: rgba(239, 68, 68, 0.3);
          color: #fca5a5;
        }
        .ps-btn-ui.danger:hover:not(:disabled) {
          background: rgba(239, 68, 68, 0.25);
        }
        .ps-icon-mini {
          background: transparent;
          border: none;
          color: #94a3b8;
          cursor: pointer;
          padding: 4px;
          border-radius: 4px;
        }
        .ps-icon-mini:hover {
          background: rgba(255, 255, 255, 0.08);
          color: #ffffff;
        }
      `
      document.head.appendChild(tag)
    }

    function renderIcon(iconName, size = 13, color = 'currentColor') {
      const common = {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: color,
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        style: { display: 'block' },
      }
      switch (iconName) {
        case 'brain':
          return h('svg', common,
            h('path', { d: 'M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z' }),
            h('path', { d: 'M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z' }),
            h('path', { d: 'M12 5v13' })
          )
        case 'circle-off':
          return h('svg', common,
            h('circle', { cx: 12, cy: 12, r: 9 }),
            h('line', { x1: 5.5, y1: 5.5, x2: 18.5, y2: 18.5 })
          )
        case 'cpu':
          return h('svg', common,
            h('rect', { x: 5, y: 5, width: 14, height: 14, rx: 2 }),
            h('path', { d: 'M9 9h6v6H9zM9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4' }),
          )
        case 'layers':
          return h('svg', common,
            h('path', { d: 'm12 2 10 5-10 5L2 7l10-5zM2 17l10 5 10-5M2 12l10 5 10-5' }),
          )
        case 'zap':
          return h('svg', common,
            h('polygon', { points: '13 2 3 14 12 14 11 22 21 10 12 10 13 2' }),
          )
        case 'shield':
          return h('svg', common,
            h('path', { d: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' }),
          )
        case 'terminal':
          return h('svg', common,
            h('polyline', { points: '4 17 10 11 4 5' }),
            h('line', { x1: 12, y1: 19, x2: 20, y2: 19 }),
          )
        case 'sparkles':
          return h('svg', common,
            h('path', { d: 'm12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3z' }),
          )
        case 'chevron':
          return h('svg', common,
            h('polyline', { points: '6 9 12 15 18 9' }),
          )
        case 'close':
          return h('svg', common,
            h('line', { x1: 18, y1: 6, x2: 6, y2: 18 }),
            h('line', { x1: 6, y1: 6, x2: 18, y2: 18 }),
          )
        case 'edit':
          return h('svg', common,
            h('path', { d: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7' }),
            h('path', { d: 'M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z' }),
          )
        case 'check':
          return h('svg', common,
            h('polyline', { points: '20 6 9 17 4 12' }),
          )
        default:
          return h('svg', common, h('circle', { cx: 12, cy: 12, r: 8 }))
      }
    }

    // ── Persona State Store ──
    const globalState = {
      activeId: 'balanced',
      modes: FALLBACK_MODES,
      loaded: false,
      modalOpen: false,
      justSwitchedAt: 0,
      listeners: new Set(),
    }

    function subscribeStore(fn) {
      globalState.listeners.add(fn)
      return () => globalState.listeners.delete(fn)
    }

    function setStore(patch) {
      Object.assign(globalState, patch)
      for (const fn of globalState.listeners) fn()
    }

    function useStore() {
      const [snap, setSnap] = React.useState({ ...globalState })
      React.useEffect(() => subscribeStore(() => setSnap({ ...globalState })), [])
      return snap
    }

    async function apiJson(url, opts) {
      const res = await fetch(url, opts)
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        throw new Error(`HTTP ${res.status}: ${text || res.statusText}`)
      }
      return res.json()
    }

    async function fetchInitialState() {
      try {
        const data = await apiJson('/api/persona-switcher/state')
        setStore({ activeId: data.activeId, modes: data.modes, loaded: true })
      } catch (err) {
        setStore({ loaded: true })
      }
    }

    async function selectMode(id) {
      try {
        const data = await apiJson('/api/persona-switcher/select', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id }),
        })
        setStore({ activeId: data.activeId, justSwitchedAt: Date.now() })
      } catch (err) {
        setStore({ activeId: id })
      }
    }

    /**
     * Compact Persona Trigger inside the Composer Tool Row (`conversation.input.left`).
     * Placed right beside Full Access. Matches DSH native trigger styling.
     */
    function InputPersonaSelect(props) {
      const { activeId, modes, loaded } = useStore()
      const [open, setOpen] = React.useState(false)
      const wrapRef = React.useRef(null)
      const t = props?.t || ((k) => EN[k] || k)

      React.useEffect(() => {
        if (!loaded) void fetchInitialState()
      }, [loaded])

      // Close popover on click outside
      React.useEffect(() => {
        if (!open) return
        const onDown = (e) => {
          if (wrapRef.current && !wrapRef.current.contains(e.target)) {
            setOpen(false)
          }
        }
        document.addEventListener('mousedown', onDown, true)
        return () => document.removeEventListener('mousedown', onDown, true)
      }, [open])

      const activeMode = modes.find((m) => m.id === activeId) || modes[0] || FALLBACK_MODES[0]
      const activeColor = activeMode.color || '#60a5fa'

      // 1-Click quick cycle to next persona
      const handleCycle = (e) => {
        e.stopPropagation()
        const idx = modes.findIndex((m) => m.id === activeId)
        const nextIdx = (idx + 1) % modes.length
        void selectMode(modes[nextIdx].id)
      }

      const handleItemClick = (id) => {
        setOpen(false)
        void selectMode(id)
      }

      return h('div', {
        ref: wrapRef,
        className: 'ps-input-wrap',
        'data-persona-input-control': true,
      },
        // Native-styled Trigger Button
        h('button', {
          type: 'button',
          className: open ? 'ps-trigger open' : 'ps-trigger',
          title: `${t('cycleHint')} (Current: ${activeMode.name})`,
          onClick: () => setOpen((v) => !v),
        },
          // Left icon: click to cycle
          h('span', {
            className: 'ps-trigger-icon-btn',
            title: '1-click quick switch to next persona',
            onClick: handleCycle,
          }, renderIcon(activeMode.icon, 13, activeColor)),

          // Label: Mode name
          h('span', { className: 'ps-trigger-label' }, activeMode.name),

          // Right chevron
          h('span', { className: 'ps-trigger-chevron' }, renderIcon('chevron', 10)),
        ),

        // Popover Menu
        open ? h('div', { className: 'ps-popover', role: 'menu' },
          h('div', { className: 'ps-popover-head' },
            h('span', { className: 'ps-popover-title' }, t('modeLabel')),
            h('span', { className: 'ps-popover-hint' }, '1-click to switch'),
          ),

          h('div', { className: 'ps-popover-list' },
            modes.map((m) => {
              const isActive = m.id === activeId
              const itemColor = m.color || '#60a5fa'
              return h('button', {
                key: m.id,
                type: 'button',
                className: isActive ? 'ps-popover-item active' : 'ps-popover-item',
                onClick: () => handleItemClick(m.id),
              },
                h('span', { className: 'ps-item-icon' }, renderIcon(m.icon, 14, itemColor)),
                h('div', { className: 'ps-item-text' },
                  h('span', { className: 'ps-item-name', style: isActive ? { color: itemColor } : {} }, m.name),
                  m.shortDesc ? h('span', { className: 'ps-item-desc' }, m.shortDesc) : null,
                ),
                isActive ? h('span', { className: 'ps-item-check', style: { backgroundColor: itemColor, color: itemColor } }) : null,
              )
            }),
          ),

          h('div', { className: 'ps-popover-divider' }),

          h('button', {
            type: 'button',
            className: 'ps-popover-foot-btn',
            onClick: () => {
              setOpen(false)
              setStore({ modalOpen: true })
            },
          },
            renderIcon('edit', 12, '#8b92a1'),
            h('span', null, t('editPrompts')),
          ),
        ) : null,
      )
    }

    /**
     * Modal dialog: Customize prompts or create new custom persona modes.
     */
    function PersonaEditorModal(props) {
      const { modalOpen, activeId, modes } = useStore()
      const t = props?.t || ((k) => EN[k] || k)

      const [draftModes, setDraftModes] = React.useState(modes)
      const [selectedId, setSelectedId] = React.useState(activeId)
      const [saving, setSaving] = React.useState(false)
      const [error, setError] = React.useState('')

      React.useEffect(() => {
        if (modalOpen) {
          setDraftModes(modes.map((m) => ({ ...m })))
          setSelectedId(activeId)
          setError('')
        }
      }, [modalOpen, modes, activeId])

      if (!modalOpen) return null

      const selected = draftModes.find((m) => m.id === selectedId) || draftModes[0]

      const updateSelected = (patch) => {
        if (!selected) return
        setDraftModes((prev) =>
          prev.map((m) => (m.id === selected.id ? { ...m, ...patch } : m)),
        )
      }

      const addCustomMode = () => {
        if (draftModes.length >= 20) return
        const id = 'custom-' + Date.now().toString(36).slice(-4)
        const fresh = {
          id,
          name: 'Custom Mode',
          shortDesc: 'Custom system prompt instructions',
          icon: 'terminal',
          color: '#22d3ee',
          builtin: false,
          prompt: 'Follow these specialized instructions:\n- ',
        }
        setDraftModes((prev) => [...prev, fresh])
        setSelectedId(id)
      }

      const deleteSelected = () => {
        if (!selected || draftModes.length <= 1) return
        const next = draftModes.filter((m) => m.id !== selected.id)
        setDraftModes(next)
        setSelectedId(next[0].id)
      }

      const handleSave = async () => {
        setSaving(true)
        setError('')
        try {
          const data = await apiJson('/api/persona-switcher/modes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ modes: draftModes, activeId: selected?.id ?? activeId }),
          })
          setStore({ activeId: data.activeId, modes: data.modes, modalOpen: false, justSwitchedAt: Date.now() })
        } catch (err) {
          setError(String(err?.message ?? err))
        } finally {
          setSaving(false)
        }
      }

      const handleReset = async () => {
        setSaving(true)
        setError('')
        try {
          const data = await apiJson('/api/persona-switcher/reset', { method: 'POST' })
          setDraftModes(data.modes.map((m) => ({ ...m })))
          setSelectedId(data.activeId)
          setStore({ activeId: data.activeId, modes: data.modes })
        } catch (err) {
          setError(String(err?.message ?? err))
        } finally {
          setSaving(false)
        }
      }

      return h('div', {
        className: 'ps-modal-backdrop',
        role: 'presentation',
        onMouseDown: (e) => {
          if (e.target === e.currentTarget && !saving) setStore({ modalOpen: false })
        },
      },
        h('div', { className: 'ps-modal', role: 'dialog', 'aria-modal': true, 'aria-label': t('editTitle') },
          h('div', { className: 'ps-modal-head' },
            h('h2', { className: 'ps-modal-title' },
              renderIcon('sparkles', 16, '#c084fc'),
              t('editTitle'),
            ),
            h('button', {
              type: 'button',
              className: 'ps-icon-mini',
              disabled: saving,
              onClick: () => setStore({ modalOpen: false }),
            }, renderIcon('close', 14)),
          ),
          h('div', { className: 'ps-modal-body' },
            h('div', { className: 'ps-modal-list' },
              draftModes.map((m) =>
                h('button', {
                  key: m.id,
                  type: 'button',
                  className: m.id === selected?.id ? 'ps-list-item selected' : 'ps-list-item',
                  onClick: () => setSelectedId(m.id),
                },
                  renderIcon(m.icon, 14, m.color || '#60a5fa'),
                  h('span', { style: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, m.name),
                ),
              ),
              h('button', {
                type: 'button',
                className: 'ps-btn-ui',
                style: { marginTop: 8, width: '100%', textAlign: 'center' },
                onClick: addCustomMode,
              }, t('addMode')),
            ),
            selected ? h('div', { className: 'ps-modal-editor' },
              h('div', { className: 'ps-field-row' },
                h('div', { className: 'ps-field' },
                  h('label', null, t('nameLabel')),
                  h('input', {
                    className: 'ps-input',
                    type: 'text',
                    maxLength: 28,
                    value: selected.name,
                    onChange: (e) => updateSelected({ name: e.target.value }),
                  }),
                ),
                h('div', { className: 'ps-field' },
                  h('label', null, t('descLabel')),
                  h('input', {
                    className: 'ps-input',
                    type: 'text',
                    maxLength: 90,
                    value: selected.shortDesc || '',
                    onChange: (e) => updateSelected({ shortDesc: e.target.value }),
                  }),
                ),
              ),
              h('div', { className: 'ps-field-row' },
                h('div', { className: 'ps-field' },
                  h('label', null, t('iconLabel')),
                  h('div', { className: 'ps-icon-picker' },
                    ['sparkles', 'cpu', 'layers', 'zap', 'shield', 'terminal'].map((ic) =>
                      h('button', {
                        key: ic,
                        type: 'button',
                        className: selected.icon === ic ? 'ps-icon-opt active' : 'ps-icon-opt',
                        onClick: () => updateSelected({ icon: ic }),
                      }, renderIcon(ic, 14, selected.icon === ic ? (selected.color || '#fff') : '#8b92a1')),
                    ),
                  ),
                ),
                h('div', { className: 'ps-field' },
                  h('label', null, t('colorLabel')),
                  h('div', { className: 'ps-swatches' },
                    COLOR_SWATCHES.map((col) =>
                      h('button', {
                        key: col,
                        type: 'button',
                        className: selected.color === col ? 'ps-swatch active' : 'ps-swatch',
                        style: { backgroundColor: col },
                        onClick: () => updateSelected({ color: col }),
                      }),
                    ),
                  ),
                ),
              ),
              h('div', { className: 'ps-field', style: { flex: 1 } },
                h('label', null, t('promptLabel')),
                h('textarea', {
                  className: 'ps-textarea',
                  placeholder: t('promptPlaceholder'),
                  value: selected.prompt || '',
                  onChange: (e) => updateSelected({ prompt: e.target.value }),
                }),
              ),
              error ? h('div', { style: { color: '#f87171', fontSize: 12 } }, error) : null,
            ) : null,
          ),
          h('div', { className: 'ps-modal-foot' },
            h('div', { style: { display: 'flex', gap: 8 } },
              h('button', {
                type: 'button',
                className: 'ps-btn-ui',
                disabled: saving,
                onClick: () => { void handleReset() },
              }, t('reset')),
              selected && !selected.builtin && draftModes.length > 1 ? h('button', {
                type: 'button',
                className: 'ps-btn-ui danger',
                disabled: saving,
                onClick: deleteSelected,
              }, t('deleteMode')) : null,
            ),
            h('div', { style: { display: 'flex', gap: 8 } },
              h('button', {
                type: 'button',
                className: 'ps-btn-ui',
                disabled: saving,
                onClick: () => setStore({ modalOpen: false }),
              }, t('cancel')),
              h('button', {
                type: 'button',
                className: 'ps-btn-ui primary',
                disabled: saving,
                onClick: () => { void handleSave() },
              }, saving ? '…' : t('save')),
            ),
          ),
        ),
      )
    }

    const plugin = {
      inject: ['slots', 'locale'],
      apply(ctx) {
        injectStyles()
        void fetchInitialState()

        ctx.effect(() => ctx.locale.register(NS, { en: EN }), 'persona-switcher: locale')

        // 1. Persona Switcher: Composer Bottom Left (next to Full access)
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: SLOT_INPUT_LEFT_ID,
          order: 10,
          locale: NS,
        }, InputPersonaSelect))

        // 2. Modal Overlay for Prompt Customization
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: SLOT_MODAL_ID,
          locale: NS,
        }, PersonaEditorModal))
      },
    }

    return plugin
  },
})
