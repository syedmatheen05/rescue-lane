/* RoadAssist 24/7 — progressive enhancement.
   Everything here is optional: pages, forms and links all work without this file. */
(() => {
    'use strict';

    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    /* 1. Mobile menu ------------------------------------------------------- */
    const header = $('[data-header]');
    const toggle = $('[data-nav-toggle]');
    if (header && toggle) {
        const setOpen = (open) => {
            header.classList.toggle('is-open', open);
            toggle.setAttribute('aria-expanded', String(open));
            toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        };
        toggle.addEventListener('click', () => setOpen(!header.classList.contains('is-open')));
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && header.classList.contains('is-open')) {
                setOpen(false);
                toggle.focus();
            }
        });
        document.addEventListener('click', (event) => {
            if (header.classList.contains('is-open') && !header.contains(event.target)) setOpen(false);
        });
        window.matchMedia('(min-width: 1160px)').addEventListener('change', (event) => {
            if (event.matches) setOpen(false);
        });
    }

    /* 2. Toasts (flashed messages) ----------------------------------------- */
    const dismissToast = (toast) => {
        toast.classList.add('is-leaving');
        setTimeout(() => toast.remove(), 220);
    };
    $$('[data-toast]').forEach((toast) => {
        const close = $('[data-toast-close]', toast);
        if (close) close.addEventListener('click', () => dismissToast(toast));
        // Errors and warnings stay until dismissed; success and info fade on their own.
        if (toast.dataset.kind === 'success' || toast.dataset.kind === 'info') {
            let timer;
            const start = () => { timer = setTimeout(() => dismissToast(toast), 6500); };
            const stop = () => clearTimeout(timer);
            toast.addEventListener('mouseenter', stop);
            toast.addEventListener('mouseleave', start);
            toast.addEventListener('focusin', stop);
            toast.addEventListener('focusout', start);
            start();
        }
    });

    /* 3. Confirmation dialog for destructive actions ------------------------ */
    // Without <dialog> support the inline confirm() on the form stays in place.
    if (typeof HTMLDialogElement === 'function') {
        let dialog;
        const ensureDialog = () => {
            if (dialog) return dialog;
            dialog = document.createElement('dialog');
            dialog.className = 'dialog';
            dialog.setAttribute('aria-labelledby', 'dialog-title');
            dialog.innerHTML =
                '<form method="dialog">' +
                '<div class="dialog-body"><h2 class="dialog-title" id="dialog-title">Please confirm</h2><p class="dialog-text"></p></div>' +
                '<div class="dialog-actions">' +
                '<button type="submit" class="btn btn-outline" value="cancel">Cancel</button>' +
                '<button type="submit" class="btn btn-danger" value="confirm"></button>' +
                '</div></form>';
            dialog.addEventListener('click', (event) => {
                if (event.target === dialog) dialog.close('cancel');
            });
            document.body.appendChild(dialog);
            return dialog;
        };
        const ask = (message, label) => new Promise((resolve) => {
            const box = ensureDialog();
            $('.dialog-text', box).textContent = message;
            $('.btn-danger', box).textContent = label;
            box.returnValue = 'cancel';
            box.addEventListener('close', () => resolve(box.returnValue === 'confirm'), { once: true });
            box.showModal();
        });
        $$('form[data-confirm]').forEach((form) => {
            form.removeAttribute('onsubmit');
            form.addEventListener('submit', (event) => {
                event.preventDefault();
                const button = $('[type="submit"]', form);
                const label = button ? button.textContent.trim() || 'Delete' : 'Delete';
                ask(form.dataset.confirm, label).then((confirmed) => {
                    if (confirmed) form.submit();
                });
            });
        });
    }

    /* 4. Forms: inline validation messages + double-submit protection ------- */
    const clearError = (field) => {
        if (!field || !field.classList) return;
        field.classList.remove('is-invalid');
        field.removeAttribute('aria-invalid');
        const host = field.type === 'radio' ? field.closest('.form-check')?.parentElement : field.parentElement;
        if (!host) return;
        $$('.invalid-feedback', host).forEach((node) => node.remove());
    };
    const showError = (field) => {
        clearError(field);
        const message = document.createElement('div');
        message.className = 'invalid-feedback';
        message.id = `${field.id || field.name}-error`;
        message.textContent = field.validationMessage;
        if (field.type === 'radio') {
            const group = field.closest('.form-check')?.parentElement;
            if (group) group.appendChild(message);
        } else {
            field.classList.add('is-invalid');
            field.insertAdjacentElement('afterend', message);
            field.setAttribute('aria-describedby', message.id);
        }
        field.setAttribute('aria-invalid', 'true');
    };
    const startLoading = (button) => {
        if (!button || button.classList.contains('is-loading')) return;
        button.classList.add('is-loading');
        button.setAttribute('aria-busy', 'true');
        // Disable after the submit has been collected so the button's own value is still sent.
        setTimeout(() => { button.disabled = true; }, 0);
    };

    $$('form').forEach((form) => {
        if (form.hasAttribute('data-confirm')) return;
        form.noValidate = true; // we show the browser's messages inline instead of in a bubble
        form.addEventListener('submit', (event) => {
            if (!form.checkValidity()) {
                event.preventDefault();
                const seen = new Set();
                const invalid = Array.from(form.elements).filter((field) => field.willValidate && !field.checkValidity());
                invalid.forEach((field) => {
                    if (field.type === 'radio') {
                        if (seen.has(field.name)) return;
                        seen.add(field.name);
                    }
                    showError(field);
                });
                if (invalid[0]) invalid[0].focus();
                return;
            }
            if ((form.method || '').toLowerCase() === 'post') {
                startLoading(event.submitter || $('[type="submit"]', form));
            }
        });
        const reset = (event) => clearError(event.target);
        form.addEventListener('input', reset);
        form.addEventListener('change', reset);
    });

    // Coming back with the browser's Back button must not leave a submit button stuck.
    window.addEventListener('pageshow', (event) => {
        if (!event.persisted) return;
        $$('.btn.is-loading').forEach((button) => {
            button.classList.remove('is-loading');
            button.removeAttribute('aria-busy');
            button.disabled = false;
        });
    });

    // Put the cursor on the first field the server rejected.
    const firstServerError = $('.form-control.is-invalid, .form-select.is-invalid');
    if (firstServerError) firstServerError.focus({ preventScroll: false });

    /* 5. Copy request ID --------------------------------------------------- */
    $$('[data-copy]').forEach((button) => {
        button.addEventListener('click', async () => {
            const value = button.dataset.copy;
            try {
                await navigator.clipboard.writeText(value);
            } catch (error) {
                const helper = document.createElement('textarea');
                helper.value = value;
                helper.setAttribute('readonly', '');
                helper.style.position = 'fixed';
                helper.style.opacity = '0';
                document.body.appendChild(helper);
                helper.select();
                try { document.execCommand('copy'); } catch (ignored) { /* nothing more to try */ }
                helper.remove();
            }
            const label = $('.copy-label', button);
            if (!label) return;
            const original = label.textContent;
            label.textContent = 'Copied';
            setTimeout(() => { label.textContent = original; }, 1800);
        });
    });

    /* 6. Admin tabs on small screens: keep the current section in view ------ */
    const current = $('.admin-side [aria-current="page"]');
    if (current && window.matchMedia('(max-width: 899px)').matches) {
        current.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
})();
