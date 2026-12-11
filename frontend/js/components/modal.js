/**
 * CampusSphere AI — Universal Modal Component
 */
const Modal = {
  backdrop: null,
  card: null,
  titleEl: null,
  bodyEl: null,
  footerEl: null,

  init() {
    if (this.backdrop) return;

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop';
    this.backdrop.id = 'appModal';

    this.backdrop.innerHTML = `
      <div class="modal-card" id="modalCard">
        <div class="modal-header">
          <h3 id="modalTitle" style="font-size: 1.15rem; font-weight: 700; color: #0f172a"></h3>
          <button class="modal-close-btn" id="modalCloseBtn" title="Close dialog">
            ${Icons.x(18)}
          </button>
        </div>
        <div class="modal-body" id="modalBody"></div>
        <div class="modal-footer" id="modalFooter" style="display: none; padding: 16px 26px; border-top: 1px solid var(--border-light); justify-content: flex-end; gap: 10px; background: #f8fafc"></div>
      </div>
    `;

    document.body.appendChild(this.backdrop);

    this.card = this.backdrop.querySelector('#modalCard');
    this.titleEl = this.backdrop.querySelector('#modalTitle');
    this.bodyEl = this.backdrop.querySelector('#modalBody');
    this.footerEl = this.backdrop.querySelector('#modalFooter');

    this.backdrop.querySelector('#modalCloseBtn').onclick = () => this.close();
    this.backdrop.onclick = (e) => {
      if (e.target === this.backdrop) this.close();
    };

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.backdrop.style.display === 'flex') {
        this.close();
      }
    });
  },

  open({ title, content, footerHtml, isWide = false }) {
    this.init();
    this.titleEl.innerHTML = title || 'Details';
    
    if (typeof content === 'string') {
      this.bodyEl.innerHTML = content;
    } else if (content instanceof HTMLElement) {
      this.bodyEl.innerHTML = '';
      this.bodyEl.appendChild(content);
    }

    if (footerHtml) {
      this.footerEl.style.display = 'flex';
      this.footerEl.innerHTML = footerHtml;
    } else {
      this.footerEl.style.display = 'none';
      this.footerEl.innerHTML = '';
    }

    if (isWide) {
      this.card.classList.add('wide');
    } else {
      this.card.classList.remove('wide');
    }

    this.backdrop.style.display = 'flex';
  },

  confirm({ title = 'Confirm Action', message = 'Are you sure you want to proceed?', confirmText = 'Confirm', confirmClass = 'btn-danger', onConfirm }) {
    this.open({
      title,
      content: `
        <div style="display: flex; gap: 16px; align-items: flex-start; padding: 8px 0">
          <div style="width: 44px; height: 44px; border-radius: 12px; background: #fee2e2; color: #dc2626; display: flex; align-items: center; justify-content: center; flex-shrink: 0">
            ${Icons.alert(22)}
          </div>
          <div>
            <p style="font-size: 0.95rem; color: #1e293b; margin-bottom: 6px; line-height: 1.5">${message}</p>
            <span style="font-size: 0.78rem; color: #64748b">This action cannot be undone.</span>
          </div>
        </div>
      `,
      footerHtml: `
        <button class="btn btn-secondary btn-sm" onclick="Modal.close()">Cancel</button>
        <button class="btn ${confirmClass} btn-sm" id="confirmDialogSubmitBtn">${confirmText}</button>
      `
    });

    const submitBtn = document.getElementById('confirmDialogSubmitBtn');
    if (submitBtn) {
      submitBtn.onclick = async () => {
        Modal.close();
        if (typeof onConfirm === 'function') {
          await onConfirm();
        }
      };
    }
  },

  close() {
    if (this.backdrop) {
      this.backdrop.style.display = 'none';
    }
  }
};
