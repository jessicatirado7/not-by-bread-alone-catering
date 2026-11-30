
(function () {
  "use strict";

  const header = document.getElementById("site-header");
  const navDrawerElement = document.getElementById("main-nav");
  const form = document.getElementById("inquiry-form");
  const eventDate = document.getElementById("eventDate");
  const submitButton = document.getElementById("submit-button");
  const submitSpinner = document.getElementById("submit-spinner");
  const submitLabel = submitButton ? submitButton.querySelector(".submit-label") : null;
  const formStatus = document.getElementById("form-status");

  function getLocalDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function setSubmitting(isSubmitting) {
    if (!submitButton || !submitSpinner || !submitLabel) {
      return;
    }

    submitButton.disabled = isSubmitting;
    form.setAttribute("aria-busy", String(isSubmitting));
    submitSpinner.classList.toggle("d-none", !isSubmitting);
    submitLabel.textContent = isSubmitting
      ? "Sending request"
      : "Send my event request";
  }

  function showStatus(type, message) {
    if (!formStatus) {
      return;
    }

    formStatus.className = `alert mt-4 alert-${type}`;
    formStatus.textContent = message;
    formStatus.setAttribute("role", type === "danger" ? "alert" : "status");
    formStatus.focus({ preventScroll: true });
  }

  function clearStatus() {
    if (!formStatus) {
      return;
    }

    formStatus.className = "alert mt-4 d-none";
    formStatus.textContent = "";
  }

  // Observe the scroll threshold after layout instead of forcing an early
  // layout calculation by reading scrollY during module initialization.
  const headerSentinel = document.querySelector(".header-sentinel");
  if (header && headerSentinel) {
    const headerObserver = new IntersectionObserver(([entry]) => {
      header.classList.toggle("is-scrolled", !entry.isIntersecting);
    });
    headerObserver.observe(headerSentinel);
  }

  if (eventDate) {
    eventDate.min = getLocalDateString();
  }

  const yearElement = document.getElementById("current-year");
  if (yearElement) {
    yearElement.textContent = String(new Date().getFullYear());
  }

  const navToggle = document.querySelector('.navbar-toggler');
  function closeNav() {
    navDrawerElement.classList.remove('is-open');
    navToggle.setAttribute('aria-expanded', 'false');
    navToggle.setAttribute('aria-label', 'Open navigation');
  }
  navToggle.addEventListener('click', () => {
    const open = navDrawerElement.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && navDrawerElement.classList.contains('is-open')) { closeNav(); navToggle.focus(); }
  });
  document.addEventListener('click', event => {
    if (!header.contains(event.target)) closeNav();
  });
  document.querySelectorAll('[data-event]').forEach(link => {
    link.addEventListener('click', () => {
      document.getElementById('eventType').value = link.dataset.event;
      clearStatus();
    });
  });
  document.querySelectorAll("#main-nav a[href^='#']").forEach((link) => {
    link.addEventListener("click", () => {
      closeNav();
    });
  });

  const mediaDialog = document.getElementById("media-player");
  const eventVideo = document.getElementById("event-video");
  if (mediaDialog && eventVideo) {
    const mediaError = document.getElementById("media-error");
    document.querySelectorAll("[data-video]").forEach((button) => {
      button.addEventListener("click", () => {
        document.getElementById("media-player-title").textContent = button.dataset.title;
        document.getElementById("media-player-description").textContent = button.dataset.description;
        document.getElementById("media-video-link").href = button.dataset.video;
        mediaError.hidden = true;
        mediaError.textContent = "";
        eventVideo.poster = button.dataset.poster;
        // There is deliberately no media src until a visitor requests a video.
        eventVideo.src = button.dataset.video;
        mediaDialog.showModal();
        eventVideo.play().catch(() => {
          // Native controls remain available if playback is interrupted or the
          // browser requires another gesture. Network errors have a fallback.
        });
      });
    });
    mediaDialog.querySelector(".media-close").addEventListener("click", () => mediaDialog.close());
    mediaDialog.addEventListener("click", (event) => {
      if (event.target !== mediaDialog) return;
      const bounds = mediaDialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) mediaDialog.close();
    });
    mediaDialog.addEventListener("close", () => {
      eventVideo.pause();
      eventVideo.removeAttribute("src");
      eventVideo.load();
    });
    eventVideo.addEventListener("error", () => {
      if (!mediaDialog.open || !eventVideo.hasAttribute("src")) return;
      mediaError.textContent = "This video could not load. Try the direct video link above.";
      mediaError.hidden = false;
    });
  }

  if (!form) {
    return;
  }

  form.addEventListener("input", event => {
    clearStatus();
    if (event.target.hasAttribute('aria-invalid')) event.target.setAttribute('aria-invalid', String(!event.target.validity.valid));
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    event.stopPropagation();
    clearStatus();

    if (!form.checkValidity()) {
      form.classList.add("is-submitted");
      form.querySelectorAll('[required]').forEach(input => input.setAttribute('aria-invalid', String(!input.validity.valid)));
      const firstInvalid = form.querySelector(":invalid");
      if (firstInvalid) {
        firstInvalid.focus();
      }
      return;
    }

    setSubmitting(true);

    try {
      const formData = new FormData(form);
      const payload = Object.fromEntries(formData.entries());

      const response = await fetch(form.action, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify(payload)
      });

      const responseText = await response.text();
      let result;

      try {
        result = JSON.parse(responseText);
      } catch (parseError) {
        throw new Error("invalid-response");
      }

      if (!response.ok || !result.success) {
        const message = result.message || "We could not send your request right now.";
        const submissionError = new Error(message);
        submissionError.isSubmissionError = true;
        throw submissionError;
      }

      form.reset();
      form.classList.remove("is-submitted");
      form.querySelectorAll("[aria-invalid]").forEach(input => input.removeAttribute("aria-invalid"));
      if (eventDate) {
        eventDate.min = getLocalDateString();
      }
      showStatus(
        "success",
        result.message || "Thank you! Your event request has been sent. We’ll be in touch soon."
      );
    } catch (error) {
      const friendlyMessage = error && error.isSubmissionError
        ? error.message
        : "We could not send your request right now. Please email nbbacatering@gmail.com directly.";
      showStatus("danger", friendlyMessage);
    } finally {
      setSubmitting(false);
    }
  });
})();
