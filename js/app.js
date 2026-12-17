/* WebPocket admin — app principal (requiere config.js, cart.js, ia.js) */
      const state = {
        formats: [],
        profiles: [],
        products: [],
        questions: [],
        links: [],
        index: 0,
        panel: null,
        cart: {},
        plans: [],
        notice: "",
        noticeType: "",
        serviceOk: false,
        registroGratis: false,
        serviceIA: false,
        auth: null,
        account: null,
        adminTab: "usuarios",
        adminSelected: null,
        waiting: false,
      };
      try { state._auctionAlertSoundEnabled = localStorage.getItem("wp_auction_alert_sound") === "1"; } catch (_) { state._auctionAlertSoundEnabled = false; }
      state._auctionAlertSeen = new Set();
      state._auctionAlertSeenReady = false;
      try {
        const rawAuth = sessionStorage.getItem("wp_auth");
        if (rawAuth && !state.auth) {
          const a = JSON.parse(rawAuth);
          if (a && (a.session || a.token)) state.auth = a;
        }
      } catch (_) {}

      const app = document.querySelector("#app"),
        pocket = document.querySelector("#pocket"),
        loaderEl = document.querySelector("#loader");
      const esc = (v) =>
        String(v ?? "").replace(
          /[&<>'"]/g,
          (ch) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              "'": "&#39;",
              '"': "&quot;",
            })[ch],
        );
      const panelMoney = (currency, amount) => `${Number(amount || 0).toFixed(2)} ${currency === "USD" || currency === "$" ? "$" : currency === "EUR" || currency === "€" ? "€" : "S/."}`;
      const auctionAlertParticipantKey = (offer) => {
        const data = offer?.datos_participante || {};
        const phoneKey = Object.keys(data).find((key) => /tel|celular|phone|whatsapp/i.test(key));
        const nameKey = Object.keys(data).find((key) => /nombre|name/i.test(key));
        const phone = String(offer?.comprador?.telefono || (phoneKey ? data[phoneKey] : "") || "").replace(/\D/g, "");
        const identity = String(offer?.comprador_id || offer?.comprador?.id || phone || (nameKey ? data[nameKey] : "") || "").trim().toLowerCase();
        return identity ? `${offer?.subasta_id || ""}|${identity}` : "";
      };
      const getAuctionAlertAudio = () => {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return null;
        if (!window._wpAuctionAlertAudioContext) window._wpAuctionAlertAudioContext = new AudioContextClass();
        return window._wpAuctionAlertAudioContext;
      };
      const enableAuctionAlertAudio = async () => {
        const context = getAuctionAlertAudio();
        if (!context) return false;
        if (context.state === "suspended") await context.resume();
        return context.state === "running";
      };
      const playAuctionAlertSound = () => {
        const context = getAuctionAlertAudio();
        if (!context || context.state !== "running") return;
        [880, 1174].forEach((frequency, index) => {
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          const start = context.currentTime + index * 0.15;
          oscillator.type = "sine";
          oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(0.14, start + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
          oscillator.connect(gain);
          gain.connect(context.destination);
          oscillator.start(start);
          oscillator.stop(start + 0.14);
        });
      };
      const ready = () => Boolean(EDGE_FUNCTION_URL);
      const ensureAppModal = () => {
        let modal = document.getElementById("app-modal");
        if (!modal) {
          modal = document.createElement("div");
          modal.id = "app-modal";
          modal.className = "app-modal hidden";
          (document.getElementById("pocket") || document.body).appendChild(modal);
        }
        modal.innerHTML =
          '<div class="app-modal-card">' +
          '<p id="app-modal-text"></p>' +
          '<div id="app-modal-actions" style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:14px;width:100%"></div>' +
          "</div>";
        return modal;
      };
      const appAlert = (msg, opts) =>
        new Promise((resolve) => {
          const modal = ensureAppModal();
          const text = document.getElementById("app-modal-text");
          const actions = document.getElementById("app-modal-actions");
          if (text) {
            const s = String(msg || "");
            const asHtml = (opts && opts.html) || (s.trim().startsWith("<") && /<\/[a-z]/i.test(s));
            if (asHtml) text.innerHTML = s;
            else text.textContent = s;
          }
          if (actions) {
            actions.innerHTML =
              '<button type="button" class="submit" id="app-modal-ok" style="width:100%">Aceptar</button>';
          }
          modal.classList.remove("hidden");
          const done = () => {
            modal.classList.add("hidden");
            resolve();
          };
          const btn = document.getElementById("app-modal-ok");
          if (btn) btn.onclick = done;
          else done();
        });
      const appConfirm = (msg) =>
        new Promise((resolve) => {
          const modal = ensureAppModal();
          const text = document.getElementById("app-modal-text");
          const actions = document.getElementById("app-modal-actions");
          if (text) text.textContent = String(msg || "");
          if (actions) {
            actions.innerHTML =
              '<button type="button" class="action" id="app-modal-cancel" style="min-width:100px">Cancelar</button>' +
              '<button type="button" class="submit" id="app-modal-ok" style="background:linear-gradient(135deg,#f87171,#dc2626);min-width:120px;flex:1">Borrar</button>';
          }
          modal.classList.remove("hidden");
          let settled = false;
          const finish = (val) => {
            if (settled) return;
            settled = true;
            modal.classList.add("hidden");
            resolve(val);
          };
          const cancelBtn = document.getElementById("app-modal-cancel");
          const okBtn = document.getElementById("app-modal-ok");
          if (cancelBtn) {
            cancelBtn.onclick = (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              finish(false);
            };
          }
          if (okBtn) {
            okBtn.onclick = (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              okBtn.disabled = true;
              okBtn.textContent = "…";
              finish(true);
            };
          }
          // tap outside card = cancel
          modal.onclick = (ev) => {
            if (ev.target === modal) finish(false);
          };
        });
      const showLoader = (text = "Cargando…") => {
        if (!loaderEl) return;
        const sub = loaderEl.querySelector(".loader-sub");
        if (sub) sub.textContent = text;
        loaderEl.classList.remove("fade-out");
      };
      const hideLoader = () => {
        if (!loaderEl) return;
        loaderEl.classList.add("fade-out");
      };
      const edge = async (body) => {
        const response = await fetch(EDGE_FUNCTION_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const rawText = await response.text();
        let data = null;
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch (_) {
          const snippet = String(rawText || "").slice(0, 80).replace(/\s+/g, " ");
          throw Error(
            response.ok
              ? "Respuesta no JSON del servidor. " + snippet
              : "Error del servidor (" +
                  response.status +
                  "). Si subes fotos, reduce el tamaño o reintenta. " +
                  snippet,
          );
        }
        if (!response.ok || (data && data.error))
          throw Error(
            (data && data.error) ||
              "No se pudo completar la operación (" + response.status + ").",
          );
        return data;
      };
      window.edge = edge;

      const code = (p) => p.codigo_cliente || `demo-${p.numero_perfil}`;
      const title = (p) => p.negocio || p.nombre || "WebPocket";
      const description = (p) =>
        p.perfil || p.descripcion || "Perfil publicado desde WebPocket.";
      const format = (p) =>
        state.formats.find((f) => String(f.id) === String(p.formato_id)) ||
        FALLBACK_FORMATS.find((f) => String(f.id) === String(p.formato_id)) ||
        state.formats[p.formatIndex % (state.formats.length || 1)] ||
        FALLBACK_FORMATS[p.formatIndex % FALLBACK_FORMATS.length] ||
        FALLBACK_FORMATS[0];
      const colors = (p) => {
        const f = format(p);
        return {
          main: p.color_principal || f.color_principal || "#38bdf8",
          second: p.color_secundario || f.color_secundario || "#a78bfa",
          bg: "#030713",
          text: "#f8fafc",
        };
      };
      const video = (p) =>
        p.urlvideo_aprobado ||
        p.urlvideo ||
        p.video ||
        VIDEO_BY_DEMO[(p.numero_perfil || 1) - 1] ||
        VIDEO_BY_DEMO[0];

      let _bgSrc = "";
      let _navLock = false;
      let _navTimer = 0;
      const setBackgroundVideo = (src, poster) => {
        const v = document.getElementById("bg-video");
        if (!v) return;
        const next = String(src || "").trim();
        if (poster) v.setAttribute("poster", poster);
        // Si es el mismo video, no recargar
        if (next && next === _bgSrc) {
          if (v.paused) v.play().catch(() => {});
          return;
        }
        _bgSrc = next;
        try {
          v.pause();
        } catch (_) {}
        // Liberar el anterior para no acumular memoria
        try {
          v.removeAttribute("src");
          while (v.firstChild) v.removeChild(v.firstChild);
          v.load();
        } catch (_) {}
        if (!next) return;
        // Cargar de forma diferida: no bloquea el hilo principal
        const apply = () => {
          v.muted = true;
          v.playsInline = true;
          v.loop = true;
          v.preload = "metadata";
          v.src = next;
          const playSafe = () => {
            const p = v.play();
            if (p && p.catch) p.catch(() => {});
          };
          v.onloadeddata = playSafe;
          v.oncanplay = playSafe;
          // timeout de seguridad por si el video no carga
          setTimeout(playSafe, 400);
        };
        // cedemos un frame para que el UI pinte el perfil primero
        if (window.requestAnimationFrame) requestAnimationFrame(() => setTimeout(apply, 0));
        else setTimeout(apply, 0);
      };

      const goProfile = (idx) => {
        if (_navLock) return;
        if (!state.profiles.length) return;
        _navLock = true;
        state.index = ((idx % state.profiles.length) + state.profiles.length) % state.profiles.length;
        state.panel = null;
        state.cart = {};
        state.zoomImg = null;
        try {
          render();
        } finally {
          clearTimeout(_navTimer);
          _navTimer = setTimeout(() => {
            _navLock = false;
          }, 350);
        }
      };
      const qFor = (p) =>
        p.preguntas ||
        state.questions.filter((q) => q.codigo_cliente === code(p));
      const parseExperiencia = (raw) => {
        if (!raw) return [];
        if (Array.isArray(raw)) {
          return raw
            .map((e) => {
              if (typeof e === "string") {
                const [t, ...rest] = e.split("||");
                return {
                  titulo: (t || e).trim(),
                  detalle: rest.join("||").trim() || "",
                  cargo: (t || e).trim(),
                  empresa: "",
                  periodo: "",
                };
              }
              return {
                titulo: e.titulo || e.cargo || e.nombre || "Experiencia",
                detalle: e.detalle || e.descripcion || e.descripcion_puesto || "",
                cargo: e.cargo || e.titulo || "",
                empresa: e.empresa || "",
                periodo: e.periodo || "",
              };
            })
            .filter((e) => e.titulo || e.detalle);
        }
        return String(raw)
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean)
          .map((line) => {
            if (line.includes("||")) {
              const [t, ...rest] = line.split("||");
              return {
                titulo: (t || "").trim(),
                detalle: rest.join("||").trim(),
                cargo: (t || "").trim(),
                empresa: "",
                periodo: "",
              };
            }
            if (line.includes("|")) {
              const [t, d] = line.split("|");
              return {
                titulo: (t || "").trim(),
                detalle: (d || "").trim(),
                cargo: (t || "").trim(),
                empresa: "",
                periodo: "",
              };
            }
            return {
              titulo: line,
              detalle: "",
              cargo: line,
              empresa: "",
              periodo: "",
            };
          });
      };

      const parseEstudios = (raw) => {
        if (!raw) return [];
        if (Array.isArray(raw)) {
          return raw
            .map((e) => {
              if (typeof e === "string") return parseEstudios(e)[0] || { tipo: "Carrera", titulo: e, institucion: "", inicio: "", fin: "", detalle: "" };
              return {
                tipo: e.tipo || e.tipo_estudio || "Carrera",
                titulo: e.titulo || e.carrera || e.nombre || "",
                institucion: e.institucion || e.lugar || e.centro || "",
                inicio: e.inicio || e.fecha_inicio || e.desde || "",
                fin: e.fin || e.fecha_fin || e.hasta || "",
                detalle: e.detalle || e.descripcion || "",
              };
            })
            .filter((e) => e.titulo || e.institucion);
        }
        return String(raw)
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean)
          .map((line) => {
            if (line.includes("||")) {
              const p = line.split("||").map((x) => x.trim());
              // tipo||titulo||institucion||inicio||fin||detalle
              if (p.length >= 3) {
                return {
                  tipo: p[0] || "Carrera",
                  titulo: p[1] || "",
                  institucion: p[2] || "",
                  inicio: p[3] || "",
                  fin: p[4] || "",
                  detalle: p.slice(5).join("||") || "",
                };
              }
              return {
                tipo: "Carrera",
                titulo: p[0] || "",
                institucion: p[1] || "",
                inicio: "",
                fin: "",
                detalle: p.slice(2).join("||") || "",
              };
            }
            return {
              tipo: "Carrera",
              titulo: line,
              institucion: "",
              inicio: "",
              fin: "",
              detalle: "",
            };
          })
          .filter((e) => e.titulo || e.institucion);
      };

      const expFor = (p) => {
        const parsed = parseExperiencia(p.experiencia);
        if (parsed.length) return parsed;
        return parseExperiencia(p.estudios);
      };
      const productsFor = (p) =>
        p.products ||
        state.products.filter((x) => x.codigo_cliente === code(p));
      const linksFor = (p) =>
        p.gallery ||
        state.links
          .filter((x) => x.codigo_cliente === code(p))
          .map((x) => x.url || x.valor_enlace)
          .filter(Boolean);
      const videoEmbedHtml = (url) => {
        const raw = String(url || "").trim();
        if (!raw) return "";
        try {
          const u = new URL(raw.startsWith("http") ? raw : "https://" + raw);
          const host = u.hostname.replace(/^www\./, "").toLowerCase();
          if (host.includes("youtube.com") || host === "youtu.be") {
            const id =
              u.searchParams.get("v") ||
              u.pathname.split("/").filter(Boolean).pop();
            if (!id) return `<p class="message">Esta página no se puede acceder al video.</p>`;
            return `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}" allowfullscreen loading="lazy" title="Video"></iframe>`;
          }
          if (host.includes("vimeo.com")) {
            const id = u.pathname.split("/").filter(Boolean).pop();
            if (!id) return `<p class="message">Esta página no se puede acceder al video.</p>`;
            return `<iframe src="https://player.vimeo.com/video/${encodeURIComponent(id)}" allowfullscreen loading="lazy" title="Video"></iframe>`;
          }
          if (/\.(mp4|webm|ogg)(\?|$)/i.test(u.pathname) || host.includes("supabase")) {
            return `<video controls playsinline src="${esc(raw)}" style="width:100%;border-radius:13px;background:#000"></video>`;
          }
          /* intento genérico iframe; si el sitio bloquea, el usuario verá vacío — mensaje de apoyo */
          return `<iframe src="${esc(raw)}" loading="lazy" title="Video" referrerpolicy="no-referrer"></iframe><p class="message">Si no se ve el video, esta página no permite incrustarlo o el formato no es compatible.</p>`;
        } catch {
          return `<p class="message">Esta página no se puede acceder al video.</p>`;
        }
      };
      function menuClass(p) {
        const f = format(p),
          pos =
            `${f.posicion_navegacion || ""} ${f.tipo_menu || ""} ${f.estilo_navegacion || ""}`.toLowerCase();
        if (pos.includes("derecha") && pos.includes("lateral"))
          return "side-right";
        if (pos.includes("izquierda") && pos.includes("lateral")) return "side";
        if (pos.includes("flotante") && pos.includes("derecha"))
          return "floating-right";
        if (pos.includes("flotante") && pos.includes("izquierda"))
          return "floating-left";
        if (pos.includes("inferior")) return "bottom";
        if (pos.includes("centr")) return "centered";
        return "";
      }
      function setNotice(text = "", type = "") {
        state.notice = text;
        state.noticeType = type;
      }
      function current() {
        return state.profiles[state.index];
      }
      /* Password field with reveal button */
      function passField(name, placeholder, label) {
        return `<div class="field"><label>${label || "Clave"}</label><div class="pass-wrap"><input name="${name}" type="password" placeholder="${placeholder || "Tu clave"}" autocomplete="current-password"><button type="button" class="pass-toggle" data-pass-toggle aria-label="Mostrar u ocultar clave">Ver</button></div></div>`;
      }
      function bindPassToggles(root = app) {
        root.querySelectorAll("[data-pass-toggle]").forEach((btn) => {
          btn.onclick = () => {
            const input = btn.parentElement?.querySelector("input");
            if (!input) return;
            const show = input.type === "password";
            input.type = show ? "text" : "password";
            btn.textContent = show ? "Ocultar" : "Ver";
          };
        });
      }
      const CV_START_BASE =
        "https://cartasinteractivas-jpg.github.io/cv_start/";
      function publicProfileUrl(codigo) {
        if (!codigo) return "";
        return `${CV_START_BASE}?perfil=${encodeURIComponent(codigo)}`;
      }
      function qrImgUrl(url) {
        return `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(url)}`;
      }
      /* Doctor chat: saludo + respuestas cortas (fallback local si no hay IA) */
      const DOCTOR_GREETING =
        "Hola, soy el asistente de orientación del Dr. Mateo Valdivia. ¿En qué puedo orientarte hoy? Puedo hablar de prevención, controles y hábitos saludables. Recuerda: esto no sustituye una consulta médica presencial.";
      const DOCTOR_SHORT = [
        {
          keys: ["dolor", "cabeza", "migra"],
          ans: "El dolor de cabeza puede deberse a estrés, deshidratación o falta de sueño. Descansa, hidrátate y evita pantallas. Si es intenso o con fiebre, consulta a un médico.",
        },
        {
          keys: ["fiebre", "temperatura"],
          ans: "La fiebre es una respuesta del cuerpo. Mantente hidratado y controla la temperatura. Si supera 38.5 °C o dura más de 2 días, busca atención médica.",
        },
        {
          keys: ["gripe", "resfriado", "tos", "catarros"],
          ans: "Para resfriado o gripe leve: reposo, líquidos y higiene de manos. Si hay dificultad para respirar o fiebre alta, acude a un centro de salud.",
        },
        {
          keys: ["presión", "hipertens"],
          ans: "Controla tu presión con mediciones regulares, reduce sal y mantén actividad física. No suspendas medicación sin indicación médica.",
        },
        {
          keys: ["diabetes", "azúcar", "glucosa"],
          ans: "Mantén una alimentación equilibrada, controla porciones y realiza actividad física. Revisa glucosa según indiquen y no omitas controles.",
        },
        {
          keys: ["vacuna", "vacunación"],
          ans: "Las vacunas previenen enfermedades graves. Revisa el carné de vacunación y completa las dosis pendientes con tu centro de salud.",
        },
        {
          keys: ["embarazo", "gestación"],
          ans: "En el embarazo son clave los controles prenatales, ácido fólico y alimentación variada. Ante cualquier síntoma inusual, consulta de inmediato.",
        },
        {
          keys: ["ansiedad", "estrés", "sueño", "insomnio"],
          ans: "El sueño regular, ejercicio suave y limitar cafeína ayudan. Si la ansiedad o el insomnio afectan tu día a día, habla con un profesional de la salud.",
        },
      ];
      function doctorLocalAnswer(q) {
        const t = (q || "").toLowerCase();
        for (const row of DOCTOR_SHORT) {
          if (row.keys.some((k) => t.includes(k))) return row.ans;
        }
        return "Puedo orientarte de forma general sobre prevención y hábitos. Describe un poco más tu consulta (sin datos personales sensibles). Ante síntomas graves o urgencias, acude a un centro de salud.";
      }
      
      
      
      const parseMapCoords = (mapsUrl, lat, lng) => {
        let la = lat != null && String(lat).trim() !== "" ? Number(lat) : null;
        let ln = lng != null && String(lng).trim() !== "" ? Number(lng) : null;
        if (la != null && ln != null && !Number.isNaN(la) && !Number.isNaN(ln)) {
          return { lat: la, lng: ln };
        }
        const s = String(mapsUrl || "");
        // @-12.046374,-77.042793,17z
        let m = s.match(/@(-?\d+\.?\d*),\s*(-?\d+\.?\d*)/);
        if (m) return { lat: Number(m[1]), lng: Number(m[2]) };
        // q=-12.046,-77.042 or q=-12.046%2C-77.042
        m = s.match(/[?&]q=(-?\d+\.?\d*)[,+%20]+(-?\d+\.?\d*)/i);
        if (m) return { lat: Number(m[1]), lng: Number(m[2]) };
        // !3d-12.04!4d-77.04
        m = s.match(/!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/);
        if (m) return { lat: Number(m[1]), lng: Number(m[2]) };
        // plain " -12.046, -77.042 "
        m = s.match(/^\s*(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)\s*$/);
        if (m) return { lat: Number(m[1]), lng: Number(m[2]) };
        return null;
      };
      const mapsFromProfile = (p, styleExtra) => {
        const se = styleExtra || {};
        const maps = p.maps || se.maps || "";
        const lat = p.map_lat ?? p.mapLat ?? se.map_lat ?? se.mapLat;
        const lng = p.map_lng ?? p.mapLng ?? se.map_lng ?? se.mapLng;
        const dir = p.direccion || se.direccion || "";
        const coords = parseMapCoords(maps, lat, lng);
        let embedUrl = "";
        let openUrl = "";
        let coordText = "";
        if (coords) {
          coordText = coords.lat.toFixed(6) + ", " + coords.lng.toFixed(6);
          embedUrl =
            "https://maps.google.com/maps?q=" +
            encodeURIComponent(coords.lat + "," + coords.lng) +
            "&z=16&output=embed";
          openUrl =
            "https://www.google.com/maps?q=" +
            encodeURIComponent(coords.lat + "," + coords.lng);
        } else if (maps && /^https?:\/\//i.test(maps)) {
          openUrl = maps;
          // intentar embed genérico con la query del enlace
          try {
            const u = new URL(maps);
            const qq = u.searchParams.get("q") || dir;
            if (qq)
              embedUrl =
                "https://maps.google.com/maps?q=" +
                encodeURIComponent(qq) +
                "&z=15&output=embed";
          } catch (_) {}
        } else if (dir) {
          embedUrl =
            "https://maps.google.com/maps?q=" +
            encodeURIComponent(dir) +
            "&z=15&output=embed";
          openUrl =
            "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(dir);
        }
        return { embedUrl, openUrl, coordText, coords, dir, maps };
      };

      const socialIcons = (p, styleExtra, demoMode) => {
        const r = (styleExtra && styleExtra.redes) || {};
        const base = "https://cartasinteractivas-jpg.github.io/cv_start";
        const normWa = (v) => {
          const s = String(v || "").trim();
          if (!s) return "";
          if (/wa\.me\//i.test(s) || /api\.whatsapp\.com/i.test(s)) {
            if (/^https?:\/\//i.test(s)) return s;
            return "https://" + s.replace(/^\/\//, "");
          }
          if (/^https?:\/\//i.test(s)) return s;
          let digits = s.replace(/\D/g, "");
          if (!digits) return "";
          // Perú: 9 dígitos móviles → anteponer 51
          if (digits.length === 9 && digits.startsWith("9")) digits = "51" + digits;
          // si pegó 51 con espacios ya está en digits
          return "https://wa.me/" + digits;
        };
        const all = [
          { key: "facebook", url: r.facebook, img: base + "/face.png", alt: "Facebook" },
          { key: "instagram", url: r.instagram, img: base + "/inst.png", alt: "Instagram" },
          { key: "tiktok", url: r.tiktok, img: base + "/tik.png", alt: "TikTok" },
          { key: "whatsapp", url: normWa(r.whatsapp), img: base + "/wsp.png", alt: "WhatsApp" },
        ];
        // En ejemplos (cv_admin) siempre se muestran; al click aviso
        const items = demoMode
          ? all
          : all.filter((x) => x.url && String(x.url).trim());
        if (!items.length) return "";
        return `<div class="social-float">${items
          .map((x) => {
            const icon = `<img src="${esc(x.img)}" alt="${esc(x.alt)}" width="42" height="42" onerror="this.style.display='none';this.nextSibling&&(this.nextSibling.style.display='flex')"><span style="display:none;width:100%;height:100%;align-items:center;justify-content:center;background:#25D366;color:#fff;font-weight:900;font-size:12px;border-radius:50%">WA</span>`;
            if (demoMode) {
              return `<button type="button" data-demo-social="${esc(x.alt)}" title="${esc(x.alt)}" aria-label="${esc(x.alt)}">${icon}</button>`;
            }
            let href = String(x.url).trim();
            if (x.key !== "whatsapp" && !/^https?:\/\//i.test(href)) href = "https://" + href;
            return `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer" title="${esc(x.alt)}" aria-label="${esc(x.alt)}">${icon}</a>`;
          })
          .join("")}</div>`;
      };

      const demoSecStyle = (p) => {
        const n = Number(p.numero_perfil || state.index || 0) % 8;
        const presets = [
          { title: 40, body: 26, color: "#fef9c3", glow: "#facc15", font: "Georgia, serif", bg: "#1c1408", border: "#facc15" },
          { title: 38, body: 25, color: "#e0f2fe", glow: "#38bdf8", font: "Trebuchet MS, sans-serif", bg: "#0a1628", border: "#38bdf8" },
          { title: 42, body: 28, color: "#fce7f3", glow: "#f472b6", font: "Garamond, serif", bg: "#1a0a14", border: "#f472b6" },
          { title: 40, body: 26, color: "#dcfce7", glow: "#4ade80", font: "Verdana, sans-serif", bg: "#0a1a10", border: "#4ade80" },
          { title: 40, body: 26, color: "#ede9fe", glow: "#a78bfa", font: "Trebuchet MS, sans-serif", bg: "#120a1c", border: "#a78bfa" },
          { title: 38, body: 25, color: "#ffedd5", glow: "#fb923c", font: "Georgia, serif", bg: "#1a1008", border: "#fb923c" },
          { title: 42, body: 28, color: "#cffafe", glow: "#22d3ee", font: "Arial, Helvetica, sans-serif", bg: "#081418", border: "#22d3ee" },
          { title: 40, body: 26, color: "#fee2e2", glow: "#f87171", font: "Impact, sans-serif", bg: "#1a0a0a", border: "#f87171" },
        ];
        const s = presets[n] || presets[0];
        const main = p.color_principal || s.glow;
        return {
          ...s,
          glow: main || s.glow,
          border: main || s.border,
          css: [
            "--sec-title-size:" + s.title + "px",
            "--sec-body-size:" + s.body + "px",
            "--sec-color:" + s.color,
            "--sec-glow:" + (main || s.glow),
            "font-family:" + s.font,
          ].join(";"),
          bg: s.bg,
          border: main || s.border,
        };
      };

      function renderPanel(p) {
        if (!state.panel) return "";
        const close =
          '<button class="close" data-close aria-label="Cerrar">×</button>';
        if (state.panel === "questions") {
          const qs = qFor(p);
          const st = demoSecStyle(p);
          return `<aside class="overlay open"><section class="sheet" style="${st.css}"><div class="sheet-head"><div><span class="eyebrow">PREGUNTAS</span><h3 style="font-size:${st.title}px;color:${st.color};text-shadow:0 0 20px ${st.glow},0 0 8px ${st.glow}">Preguntas</h3></div>${close}</div><div class="card-list">${qs.map((q, i) => `<article class="faq-item" style="background:${st.bg};border:1px solid ${st.border}88;border-radius:14px;margin-bottom:10px;padding:4px"><button type="button" data-faq-toggle="${i}" style="font-size:${Math.max(18, st.body-2)}px;color:${st.color};text-shadow:0 0 14px ${st.glow}aa;font-weight:800;width:100%;text-align:left;background:transparent;border:0;padding:12px;display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:inherit;color:inherit">${esc(q.pregunta || q[0])}</b><span>+</span></button><div class="faq-body" style="font-size:${st.body}px;line-height:1.45;color:${st.color};padding:0 12px 14px">${esc(q.respuesta || q[1] || "Respuesta disponible pronto.")}</div></article>`).join("") || "<p>No hay preguntas públicas todavía.</p>"}</div></section></aside>`;
        }
        if (state.panel === "experience") {
          const ex = expFor(p);
          const st = demoSecStyle(p);
          return `<aside class="overlay open"><section class="sheet" style="${st.css}"><div class="sheet-head"><div><span class="eyebrow">TRAYECTORIA</span><h3 style="font-size:${st.title}px;color:${st.color};text-shadow:0 0 20px ${st.glow},0 0 8px ${st.glow}">Experiencia</h3></div>${close}</div><div class="card-list">${ex.map((e, i) => `<article class="exp-item" style="background:${st.bg};border:1px solid ${st.border}88;border-radius:14px;margin-bottom:10px;padding:4px"><button type="button" data-exp-toggle="${i}" style="font-size:${Math.max(18, st.body-2)}px;color:${st.color};text-shadow:0 0 14px ${st.glow}aa;font-weight:800;width:100%;text-align:left;background:transparent;border:0;padding:12px;display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-size:inherit;color:inherit">${esc(e.titulo || e.cargo || "Experiencia")}${e.empresa ? " · " + esc(e.empresa) : ""}</b><span>+</span></button><div class="exp-body" style="font-size:${st.body}px;line-height:1.45;color:${st.color};padding:0 12px 14px"><p>${e.periodo ? `<b>${esc(e.periodo)}</b><br>` : ""}${esc(e.detalle || e.descripcion || "Sin detalle")}</p></div></article>`).join("") || "<p>Sin experiencia cargada.</p>"}</div></section></aside>`;
        }
        
        if (state.panel === "maps") {
          let styleExtra = {};
          try {
            if (String(p.estilo_marco || "").startsWith("{")) styleExtra = JSON.parse(p.estilo_marco);
          } catch (_) {}
          const m = mapsFromProfile(p, styleExtra);
          return `<aside class="overlay open"><section class="sheet"><div class="sheet-head"><div><span class="eyebrow">UBICACIÓN</span><h3>${esc(title(p))}</h3></div>${close}</div>
            ${m.dir ? `<p class="location" style="margin:0 0 10px;font-size:15px;font-weight:800">⌖ ${esc(m.dir)}</p>` : ""}
            ${m.coordText ? `<p style="margin:0 0 10px;font-size:13px;opacity:.9">Coordenadas: <b id="map-coords-text">${esc(m.coordText)}</b></p>
              <button type="button" class="action" data-copy-coords style="width:100%;margin-bottom:10px">Copiar coordenadas</button>` : ""}
            ${m.openUrl ? `<a class="submit" href="${esc(m.openUrl)}" target="_blank" rel="noreferrer" style="display:flex;align-items:center;justify-content:center;text-decoration:none;margin-bottom:12px">Abrir en Google Maps</a>` : ""}
            ${m.embedUrl ? `<div class="gallery"><iframe src="${esc(m.embedUrl)}" title="Mapa" loading="lazy" referrerpolicy="no-referrer-when-downgrade" style="width:100%;aspect-ratio:1/1;border:0;border-radius:14px;background:#0a1020"></iframe></div>` : `<p class="message">Sin ubicación. En Información agrega coordenadas o enlace de Maps.</p>`}
            <p class="message" style="margin-top:10px">Tip: en Google Maps mantén pulsado el punto → copiar coordenadas → pégalas en tu perfil.</p>
          </section></aside>`;
        }

        if (state.panel === "info") {
          const dir = p.direccion || "";
          const tel = String(p.telefono || p.celular || "").replace(/\D/g, "");
          const dni = p.dni || p.documento || "";
          const wa = tel ? `https://wa.me/51${tel.replace(/^51/, "")}` : "";
          const call = tel ? `tel:+${tel.startsWith("51") ? tel : "51" + tel}` : "";
          const st = demoSecStyle(p);
          return `<aside class="overlay open"><section class="sheet" style="${st.css}"><div class="sheet-head"><div><span class="eyebrow">CONTACTO</span><h3 style="font-size:${st.title}px;color:${st.color};text-shadow:0 0 20px ${st.glow},0 0 8px ${st.glow}">Información</h3></div>${close}</div>
            <div class="info-hero" style="background:${st.bg};border:1px solid ${st.border}88;border-radius:16px;padding:16px">
              ${dni ? `<p class="info-label">DNI / Documento</p><p class="info-value" style="font-size:${st.title}px;color:${st.color};text-shadow:0 0 18px ${st.glow}">${esc(dni)}</p>` : ""}
              ${tel ? `<p class="info-label">Teléfono</p><p class="info-value" style="font-size:${st.title}px;color:${st.color};text-shadow:0 0 18px ${st.glow}">${esc(p.telefono || tel)}</p>
                <div class="profile-tools" style="justify-content:center;margin-bottom:12px">
                  <a class="action primary" style="text-decoration:none" href="${esc(wa)}" target="_blank" rel="noreferrer">WhatsApp</a>
                  <a class="action" style="text-decoration:none" href="${esc(call)}">Llamar</a>
                </div>` : ""}
              ${dir ? `<p class="info-label">Dirección</p><p class="info-value" style="font-size:${st.body + 4}px;color:${st.color};text-shadow:0 0 18px ${st.glow}">${esc(dir)}</p>` : ""}
              ${!dni && !tel && !dir ? "<p>Sin datos de contacto.</p>" : ""}
            </div></section></aside>`;
        }

        if (state.panel === "products") {
          const products = productsFor(p).map((x, i) => {
            if (typeof x === "string") {
              return {
                descripcion: x,
                precio: [12, 18, 28, 35, 9][i] || 15,
                foto: "",
              };
            }
            // Usar SOLO la foto del producto; no forzar comida
            return {
              ...x,
              foto: x.foto || x.url_foto || "",
            };
          });
          const cartStyle = (
            p.estilo_tarjetas ||
            format(p).estilo_tarjetas ||
            ""
          ).toLowerCase();
          const cartClass =
            cartStyle.includes("carrusel") ? "cart-carrusel" :
            cartStyle.includes("grilla") ? "cart-grilla" :
            cartStyle.includes("lista") ? "cart-lista" :
            cartStyle.includes("vitrina") ? "cart-vitrina" :
            cartStyle.includes("market") ? "cart-market" :
            "card-list";
          const cartHint =
            cartClass === "cart-carrusel" ? "Desliza → carrusel de productos" :
            cartClass === "cart-grilla" ? "Vista grilla · 2 columnas" :
            cartClass === "cart-lista" ? "Lista compacta" :
            cartClass === "cart-vitrina" ? "Vitrina grande · una foto protagonista" :
            cartClass === "cart-market" ? "Estilo market / pedido rápido" :
            "Productos";
          const total = Object.entries(state.cart).reduce(
            (n, [id, qty]) =>
              n +
              qty *
                (products.find((x) => (x.descripcion || "") === id)?.precio ||
                  0),
            0,
          );
          const n = Number(p.numero_perfil || 5);
          const estilo = String(p.estilo_tarjetas || cartClass || "").toLowerCase();
          const isSwipe = n === 5 || estilo.includes("swipe");
          const isMarket = n === 6 || estilo.includes("market");
          const isLista = n === 7 || estilo.includes("lista");
          const isGrid = n === 8 || estilo.includes("grilla");
          const cards = products.map((x, i) => {
            const idRaw = String(x.descripcion || "Producto");
            const qty = state.cart[idRaw] || 0;
            const name = esc(idRaw);
            const idAttr = esc(idRaw);
            const price = Number(x.precio || 0).toFixed(2);
            const nPerfil = Number(p.numero_perfil || 0);
            const themeFallback = (() => {
              // 7 = taller, 8 = polos, 5-6 = comida
              if (nPerfil === 8) {
                const polos = [
                  "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=600&q=80",
                  "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?auto=format&fit=crop&w=600&q=80",
                  "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=600&q=80",
                  "https://images.unsplash.com/photo-1503341504253-dff4815485f1?auto=format&fit=crop&w=600&q=80",
                  "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=600&q=80",
                ];
                return polos[i % polos.length];
              }
              if (nPerfil === 7) {
                const autos = [
                  "https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=600&q=80",
                  "https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=600&q=80",
                  "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=600&q=80",
                  "https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=600&q=80",
                  "https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=600&q=80",
                ];
                return autos[i % autos.length];
              }
              return DEMO_FOOD[i % DEMO_FOOD.length];
            })();
            const img = esc(x.foto || themeFallback || "");
            if (!img) return "";
            const actions = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
                <button type="button" class="btn-pedir" data-qty="+" data-id="${idAttr}">Pedir</button>
                <button type="button" class="btn-quitar" data-qty="-" data-id="${idAttr}">Quitar</button>
                ${qty ? `<span style="font-size:12px;align-self:center;opacity:.9">×${qty}</span>` : ""}
              </div>`;
            if (isMarket) {
              return `<article class="card product">
                <img src="${img}" alt="" data-zoom-src="${img}">
                <div><b>${name}</b><p style="margin:2px 0;font-weight:900;color:#fde68a">S/. ${price}</p></div>
                <div style="display:flex;flex-direction:column;gap:6px">
                  <button type="button" class="btn-pedir" data-qty="+" data-id="${idAttr}">Pedir</button>
                  <button type="button" class="btn-quitar" data-qty="-" data-id="${idAttr}">Quitar</button>
                </div>
              </article>`;
            }
            if (isLista) {
              return `<article class="card product">
                <img src="${img}" alt="" data-zoom-src="${img}">
                <div><b>${name}</b><p style="font-weight:900;color:#fde68a">S/. ${price}</p>${actions}</div>
              </article>`;
            }
            if (isGrid) {
              return `<article class="card product">
                <img src="${img}" alt="" data-zoom-src="${img}">
                <div class="prod-body"><b style="font-size:13px">${name}</b><p style="font-weight:900;color:#fde68a">S/. ${price}</p>${actions}</div>
              </article>`;
            }
            // swipe / foto grande · se desliza hacia abajo
            return `<article class="card product">
              <img src="${img}" alt="" data-zoom-src="${img}">
              <div class="prod-body">
                <b style="font-size:17px">${name}</b>
                <p style="font-weight:900;color:#fde68a;margin:4px 0">S/. ${price}</p>
                ${actions}
              </div>
            </article>`;
          }).join("");
          const wrapClass = isGrid
            ? "demo-grid"
            : isMarket
              ? "demo-market"
              : isLista
                ? "demo-lista"
                : "demo-swipe";
          const label = isSwipe
            ? "SWIPE · FOTO GRANDE"
            : isMarket
              ? "MARKET · PEDIDO RÁPIDO"
              : isLista
                ? "LISTA PRO"
                : isGrid
                  ? "GRILLA 2 COLUMNAS"
                  : "CARRITO";
          return `<aside class="overlay open"><section class="sheet sheet-cart cart-normal"><div class="sheet-head"><div><span class="eyebrow">CARRITO · ${label}</span><h3>${esc(title(p))}</h3></div>${close}</div>
            <p class="cart-hint">${esc(cartHint)} · Ejemplo: en tu cuenta real eliges este diseño y el pedido sale por WhatsApp.</p>
            <div class="cart-scroll"><div class="${wrapClass}">${cards}</div></div>
            <div class="cart-footer price-box" style="position:relative"><strong>S/. ${total.toFixed(2)}</strong>
            <p style="font-size:12px;opacity:.85">Pedido demo: al continuar verás el mensaje que se enviaría por WhatsApp.</p>
            <button class="submit btn-wa" data-order style="width:100%;margin-top:8px">📱 Ver pedido / WhatsApp</button></div></section></aside>`;
        }
        if (state.panel === "gallery") {
          const videos = linksFor(p);
          return `<aside class="overlay open"><section class="sheet"><div class="sheet-head"><div><span class="eyebrow">VIDEOS DEL PERFIL</span><h3>Galería</h3></div>${close}</div><div class="gallery">${videos.map(videoEmbedHtml).join("") || "<p>Este perfil todavía no tiene videos públicos.</p>"}</div></section></aside>`;
        }
        if (state.panel === "chat") {
          return `<aside class="overlay open"><section class="sheet"><div class="sheet-head"><div><span class="eyebrow">CHAT IA · ORIENTACIÓN</span><h3>Consulta general</h3></div>${close}</div><p class="message">Información general. No reemplaza evaluación médica, diagnóstico ni atención de urgencia.</p><div id="chat-log" class="chat-log"><div class="bubble">${esc(DOCTOR_GREETING)}</div></div><form id="chat-form" class="form"><div class="grid2"><input name="question" placeholder="Escribe una consulta general" aria-label="Consulta general"><button class="submit">Enviar</button></div></form></section></aside>`;
        }
        if (state.panel === "register") return registerSheet();
        if (state.panel === "login") return loginSheet();
        if (state.panel === "account") return accountSheet();
        return "";
      }
      function registerSheet() {
        const f = state.formats[0] || FALLBACK_FORMATS[0];
        return `<aside class="overlay open"><section class="sheet sheet-access"><div class="sheet-head"><div><span class="eyebrow">REGISTRO INICIAL</span><h3>Abre tu WebPocket</h3></div><button class="close" data-close>×</button></div><p>El registro crea tu acceso. Las funciones están incluidas; Chat IA es opcional y requiere activación del administrador.</p><form id="quick-register-form" class="form"><div class="grid2"><div class="field"><label>Usuario</label><input name="usuario" placeholder="Crea tu usuario" required minlength="3" autocomplete="username"></div>${passField("clave", "Crea tu clave", "Clave", true)}</div><div class="grid2"><div class="field"><label>Tipo</label><select name="tipoPerfil"><option value="CV">CV personal</option><option value="NEGOCIO">Negocio</option></select></div><div class="field"><label>Periodo</label><select name="periodoMeses"><option value="1">1 mes</option><option value="2">2 meses</option><option value="3">3 meses</option><option value="4">4 meses</option><option value="5">5 meses</option><option value="6">6 meses</option><option value="7">7 meses</option><option value="8">8 meses</option><option value="9">9 meses</option><option value="10">10 meses</option><option value="11">11 meses</option><option value="12">12 meses</option></select></div></div><label class="checkline"><input name="ia" type="checkbox"> Quiero Chat IA (+ S/ 10 al mes; total S/ 40 al mes)</label><p class="message">Formato, colores y tipografía los eliges después, al ingresar a tu perfil.</p>${state.registroGratis ? `<p class="message ok">Registro <b>gratis</b>. No necesitas comprobante; tu cuenta se activa al registrarte.</p>` : `<div class="price-box"><span class="eyebrow">PAGO POR YAPE</span><strong id="quick-total">S/. 90.00</strong><p id="quick-detail">Perfil por 3 meses. Yape: 967 188 120.</p></div><div class="field"><label>Comprobante Yape</label><input name="receipt" type="file" accept="image/*,.pdf"></div>`}<p class="message">El administrador revisa el pago y activa la cuenta. Chat IA se activa desde el panel de administrador.</p><p id="quick-register-message" class="message hidden"></p><button class="submit">Registrar solicitud</button></form></section></aside>`;
      }
      function loginSheet() {
        return `<aside class="overlay open"><section class="sheet sheet-access"><div class="sheet-head"><div><span class="eyebrow">ACCESO</span><h3>Cliente o administrador</h3></div><button class="close" data-close>×</button></div><form id="access-form" class="form"><div class="field"><label>Usuario</label><input name="usuario" placeholder="Tu usuario" value="${esc(state.prefillUsuario || "")}"></div>${passField("clave", "Tu clave", "Clave")}<p id="access-message" class="message hidden"></p><button class="submit" style="background:linear-gradient(135deg,#4ade80,#22c55e)">Ingresar</button></form></section></aside>`;
      }
      const formatOptions = () =>
        state.formats
          .map(
            (f) => `<option value="${esc(f.id)}">${esc(f.nombre)}</option>`,
          )
          .join("");
      const listEditor = (key, label, value) => {
        const rows = String(value || "")
          .split("\n")
          .map((x) => x.trim())
          .filter(Boolean);
        const inputs = (rows.length ? rows : [""])
          .map(
            (row) =>
              `<div class="grid2"><input data-list-input="${key}" value="${esc(row)}" placeholder="${label}"><button type="button" class="action" data-remove-entry="${key}">Quitar</button></div>`,
          )
          .join("");
        return `<div class="field"><label>${label}</label><div data-list-box="${key}" class="form">${inputs}</div><input type="hidden" name="${key}" value="${esc(rows.join("\n"))}"><button type="button" class="action" data-add-entry="${key}" data-entry-label="${esc(label)}">+ Agregar ${label.toLowerCase()}</button></div>`;
      };
      

      const STUDY_TYPES = ["Carrera", "Curso", "Diploma", "Certificación", "Técnico", "Maestría", "Doctorado", "Otro"];
      const studyEditor = (value) => {
        const rows = parseEstudios(value);
        const list = (rows.length ? rows : [{ tipo: "Carrera", titulo: "", institucion: "", inicio: "", fin: "", detalle: "" }])
          .map((e) => {
            const opts = STUDY_TYPES.map(
              (tp) =>
                `<option value="${tp}"${String(e.tipo || "Carrera") === tp ? " selected" : ""}>${tp}</option>`,
            ).join("");
            return `<div class="card" data-study-edit-row style="margin-bottom:10px;padding:12px">
                <div class="field"><label>Tipo</label>
                  <select data-study-tipo>${opts}</select>
                </div>
                <div class="field"><label>Carrera / curso / programa</label>
                  <input data-study-titulo placeholder="Ej: Computación e Informática" value="${esc(e.titulo || "")}">
                </div>
                <div class="field"><label>Institución / centro</label>
                  <input data-study-institucion placeholder="Ej: Instituto CESCA · Lima" value="${esc(e.institucion || "")}">
                </div>
                <div class="grid2">
                  <div class="field"><label>Inicio</label>
                    <input data-study-inicio type="month" value="${esc(String(e.inicio || "").slice(0, 7))}" placeholder="2020-03">
                  </div>
                  <div class="field"><label>Fin / conclusión</label>
                    <input data-study-fin type="month" value="${esc(String(e.fin || "").slice(0, 7))}" placeholder="2023-12">
                  </div>
                </div>
                <div class="field"><label>Detalle (opcional)</label>
                  <textarea data-study-detalle rows="2" placeholder="Mención, especialidad, logros…">${esc(e.detalle || "")}</textarea>
                </div>
                <button type="button" class="action" data-remove-study-row>Quitar</button>
              </div>`;
          })
          .join("");
        return `<div class="field"><label>Estudios</label>
          <div id="study-edit-list" class="form">${list}</div>
          <input type="hidden" name="estudios" value="">
          <button type="button" class="action" id="study-add-row">+ Agregar estudio</button>
        </div>`;
      };

      const expEditor = (value) => {
        const rows = parseExperiencia(value);
        const list = (rows.length ? rows : [{ titulo: "", detalle: "" }])
          .map(
            (e) =>
              `<div class="card" data-exp-edit-row>
                <div class="field"><label>Título</label><input data-exp-titulo placeholder="Ej: Asistente administrativo" value="${esc(e.titulo || e.cargo || "")}"></div>
                <div class="field"><label>Detalle / experiencia</label><textarea data-exp-detalle rows="2" placeholder="Describe lo que hiciste…">${esc(e.detalle || e.descripcion || "")}</textarea></div>
                <button type="button" class="action" data-remove-exp-row>Quitar</button>
              </div>`,
          )
          .join("");
        return `<div class="field"><label>Experiencia</label><div id="exp-edit-list" class="form">${list}</div><input type="hidden" name="experiencia" value=""><button type="button" class="action" id="exp-add-row">+ Agregar experiencia</button></div>`;
      };

      const sinTituloChecked = (c) => {
        try {
          if (String(c.estilo_marco || "").startsWith("{")) {
            const j = JSON.parse(c.estilo_marco);
            if (!c.maps && j.maps) c.maps = j.maps;
            if (!c.direccion && j.direccion) c.direccion = j.direccion;
            if (j.sin_titulo === true) return true;
          }
        } catch (_) {}
        return c.sin_titulo === true || c.sin_titulo === "true" || c.ocultar_datos === true;
      };
      const profileForm = (c) =>
        `<div class="field"><label>Nombre</label><input name="nombre" value="${esc(c.nombre)}"></div>
        <div class="field"><label>Teléfono / WhatsApp</label><input name="telefono" value="${esc(c.telefono)}"></div>
        <div class="field"><label>Perfil público</label><textarea name="perfil">${esc(c.perfil)}</textarea></div>
        <label style="display:flex;align-items:center;gap:10px;margin:10px 0;font-size:13px;cursor:pointer">
          <input type="checkbox" name="sin_titulo" value="1" ${sinTituloChecked(c) ? "checked" : ""} style="width:18px;height:18px">
          Sin título y subtítulo (solo menú y botones en el perfil público)
        </label>
        ${studyEditor(c.estudios)}${expEditor(c.experiencia)}`;
      const businessForm = (c) =>
        `<div class="field"><label>Nombre del negocio</label><input name="negocio" value="${esc(c.negocio)}"></div>
        <div class="grid2"><div class="field"><label>Giro</label><input name="giro" value="${esc(c.giro)}"></div><div class="field"><label>Teléfono</label><input name="telefono" value="${esc(c.telefono)}"></div></div>
        <div class="field"><label>Dirección (texto)</label><input name="direccion" value="${esc(c.direccion || "")}" placeholder="Ej. Ate, Lima"></div>
        <div class="field"><label>Enlace Google Maps</label><input name="maps" value="${esc(c.maps || (() => { try { return JSON.parse(c.estilo_marco||"{}").maps||""; } catch { return ""; } })())}" placeholder="Pega el enlace completo de Google Maps"></div>
        <div class="grid2">
          <div class="field"><label>Latitud</label><input name="mapLat" value="${esc((() => { try { const j=JSON.parse(c.estilo_marco||"{}"); return j.map_lat||c.map_lat||""; } catch { return c.map_lat||""; } })())}" placeholder="-12.046374" inputmode="decimal"></div>
          <div class="field"><label>Longitud</label><input name="mapLng" value="${esc((() => { try { const j=JSON.parse(c.estilo_marco||"{}"); return j.map_lng||c.map_lng||""; } catch { return c.map_lng||""; } })())}" placeholder="-77.042793" inputmode="decimal"></div>
        </div>
        <p style="font-size:11px;opacity:.8;margin:0 0 10px">En Maps: mantén pulsado el lugar → <b>Copiar coordenadas</b> → pégalas aquí (ej. -12.046374, -77.042793). Así el mapa sí ubica el punto.</p>
        <div class="field"><label>Descripción</label><textarea name="perfil">${esc(c.perfil)}</textarea></div>
        <label style="display:flex;align-items:center;gap:10px;margin:10px 0;font-size:13px;cursor:pointer">
          <input type="checkbox" name="sin_titulo" value="1" ${sinTituloChecked(c) ? "checked" : ""} style="width:18px;height:18px">
          Sin título y subtítulo (solo menú y botones en el perfil público)
        </label>`;




      const auctionFieldEditor = (field = {}) => {
        const label = String(field.label || "");
        const key = String(label || field.key || "campo").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "campo";
        const type = ["text", "tel", "email", "number", "textarea", "select"].includes(field.tipo) ? field.tipo : "text";
        const options = Array.isArray(field.opciones) ? field.opciones.join(", ") : "";
        return `<div class="card auction-field-row" data-auction-field-row>
          <div class="auction-field-row-main"><div class="field"><label>Etiqueta del campo</label><input data-auction-field-label value="${esc(label)}" placeholder="Ej. Nombre"><input type="hidden" data-auction-field-key value="${esc(key)}"></div><button type="button" class="action auction-remove-field" data-auction-remove-field>Quitar</button></div>
          <div class="grid2"><div class="field"><label>Tipo de dato</label><select data-auction-field-type>${["text","tel","email","number","textarea","select"].map((x)=>`<option value="${x}" ${type===x?"selected":""}>${x}</option>`).join("")}</select></div>
          <label style="display:flex;gap:8px;align-items:center;font-size:12px"><input data-auction-field-required type="checkbox" ${field.obligatorio!==false?"checked":""}> Obligatorio</label></div>
          <div class="field" data-auction-options-wrap style="${type==="select"?"":"display:none"}"><label>Opciones separadas por coma</label><input data-auction-field-options value="${esc(options)}" placeholder="Opción 1, Opción 2"></div>
        </div>`;
      };
      const auctionRankedParticipants = (auctionId) => {
        const offers = (state._auctionOffers || []).filter((o) => String(o.subasta_id) === String(auctionId));
        const best = new Map();
        for (const offer of offers) {
          const key = String(offer.comprador_id || offer.datos_participante?.telefono || offer.datos_participante?.tel || offer.datos_participante?.nombre || offer.id);
          if (!best.has(key) || new Date(offer.created_at||0).getTime() > new Date(best.get(key).created_at||0).getTime()) best.set(key, offer);
        }
        const pick = (data, pattern) => {
          const key = Object.keys(data || {}).find((k) => pattern.test(k));
          return key ? data[key] : "";
        };
        return [...best.values()].sort((a,b)=>Number(b.monto)-Number(a.monto)||new Date(a.created_at)-new Date(b.created_at)).map((offer,index)=>{
          const data=offer.datos_participante||{}, buyer=offer.comprador||{};
          return {
            rank:index+1, name:buyer.nombre||pick(data,/nombre|name/i)||"Participante",
            phone:buyer.telefono||pick(data,/tel|celular|phone/i)||"",
            amount:Number(offer.monto||0), currency:"", payment:pick(data,/forma.?pago|metodo.?pago|payment/i)||"—",
            when:pick(data,/cuando|fecha.?pago|pagar/i)||"—", created:offer.created_at||"",
          };
        });
      };
      const auctionLatestParticipants = (auctionId) => {
        const offers=(state._auctionOffers||[]).filter((o)=>String(o.subasta_id)===String(auctionId));
        const latest=new Map();
        for(const offer of offers){
          const data=offer.datos_participante||{};
          const get=(pattern)=>{const key=Object.keys(data).find((k)=>pattern.test(k));return key?data[key]:"";};
          const phone=String(offer.comprador?.telefono||get(/tel|celular|phone/i)||"").replace(/\D/g,"");
          const key=String(offer.comprador_id||phone||get(/nombre|name/i)||offer.id);
          const prior=latest.get(key);
          if(!prior||new Date(offer.created_at||0).getTime()>new Date(prior.created_at||0).getTime())latest.set(key,offer);
        }
        return [...latest.values()].sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
      };
      const makeAuctionPdf = (title, currency, participants) => {
        const ascii = (value) => String(value == null ? "" : value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim();
        const pdfString = (value) => ascii(value).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
        const pdfMoney = (amount) => currency === "EUR" || currency === "€" ? `${Number(amount||0).toFixed(2)} EUR` : panelMoney(currency,amount);
        const perPage = 11;
        const xs=[36,78,208,326,426,496,596,696,806];
        const pages = [];
        for (let i=0;i<Math.max(1,Math.ceil(participants.length/perPage));i++) {
          const subset=participants.slice(i*perPage,(i+1)*perPage);
          const lines=[`BT /F1 18 Tf 36 565 Td (Subasta: ${pdfString(title)}) Tj ET`,`BT /F1 10 Tf 36 546 Td (Participantes ordenados por su mejor oferta. Usa el boton verde para abrir WhatsApp.) Tj ET`];
          const headers=["Puesto","Nombre","Telefono","Ultimo monto","Pago","Cuando pagara","Fecha oferta","WhatsApp"];
          const top=525,headH=32,rowH=42;
          const rect=(x,y,w,h)=>`${x} ${y} ${w} ${h} re S`;
          xs.slice(0,-1).forEach((x,k)=>lines.push(rect(x,top-headH,xs[k+1]-x,headH)));
          headers.forEach((text,k)=>lines.push(`BT /F1 10 Tf ${xs[k]+4} ${top-21} Td (${pdfString(text)}) Tj ET`));
          subset.forEach((p,j)=>{
            const yTop=top-headH-j*rowH,yBottom=yTop-rowH;
            xs.slice(0,-1).forEach((x,k)=>lines.push(rect(x,yBottom,xs[k+1]-x,rowH)));
            const digits=String(p.phone||"").replace(/\D/g,"");
            const message=encodeURIComponent(`Hola ${ascii(p.name)}, te contacto por la subasta ${ascii(title)}. Tu ultimo monto registrado es ${ascii(pdfMoney(p.amount))}.`);
            const wa=digits?`https://wa.me/${digits.length===9?"51":""}${digits}?text=${message}`:"";
            const values=[p.rank,p.name,p.phone,pdfMoney(p.amount),p.payment,p.when,p.created?new Date(p.created).toLocaleDateString():""];
            values.forEach((value,k)=>{
              const size=k===1||k===2?12:k===3?13:9;
              const maxChars=Math.floor((xs[k+1]-xs[k]-8)/(size*0.52));
              lines.push(`BT /F1 ${size} Tf ${xs[k]+4} ${yBottom+15} Td (${pdfString(value).slice(0,maxChars)}) Tj ET`);
            });
            if(wa){lines.push(`q 0.08 0.62 0.34 rg ${xs[7]+6} ${yBottom+7} ${xs[8]-xs[7]-12} 28 re f 1 1 1 rg BT /F1 11 Tf ${xs[7]+20} ${yBottom+16} Td (WhatsApp) Tj ET Q`);}
          });
          lines.push(`BT /F1 9 Tf 740 18 Td (Pagina ${i+1}/${Math.max(1,Math.ceil(participants.length/perPage))}) Tj ET`);
          pages.push({content:lines.join("\n"),subset});
        }
        const objects=[null,"<< /Type /Catalog /Pages 2 0 R >>","","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
        const pageIds=[];
        let nextAnnotationId=4+pages.length*2;
        pages.forEach((page,i)=>{
          const {content,subset}=page;
          const pageId=4+i*2, streamId=pageId+1;
          pageIds.push(pageId);
          const annots=[];
          subset.forEach((person,j)=>{const digits=String(person.phone||"").replace(/\D/g,"");if(!digits)return;const message=encodeURIComponent(`Hola ${ascii(person.name)}, te contacto por la subasta ${ascii(title)}. Tu ultimo monto registrado es ${ascii(pdfMoney(person.amount))}.`);const wa=`https://wa.me/${digits.length===9?"51":""}${digits}?text=${message}`;const y=525-32-j*42-42+7;const id=nextAnnotationId++;annots.push(`${id} 0 R`);objects[id]=`<< /Type /Annot /Subtype /Link /Rect [702 ${y} 800 ${y+28}] /Border [0 0 0] /A << /S /URI /URI (${pdfString(wa)}) >> >>`;});
          objects[pageId]=`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 3 0 R >> >> /Contents ${streamId} 0 R${annots.length?` /Annots [${annots.join(" ")}]`:""} >>`;
          objects[streamId]=`<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
        });
        objects[2]=`<< /Type /Pages /Kids [${pageIds.map(id=>`${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
        let output="%PDF-1.4\n", offsets=[0];
        for(let id=1;id<objects.length;id++){ offsets[id]=output.length; output+=`${id} 0 obj\n${objects[id]}\nendobj\n`; }
        const xref=output.length;
        output+=`xref\n0 ${objects.length}\n0000000000 65535 f \n`;
        for(let id=1;id<objects.length;id++) output+=`${String(offsets[id]).padStart(10,"0")} 00000 n \n`;
        output+=`trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
        return new Blob([output],{type:"application/pdf"});
      };
      function auctionManagementMarkup() {
        const a = state.account || {};
        const products = (a.products || []).filter((p) => p.activo !== false);
        const allAuctions = state._auctions || [];
        const endedStates = new Set(["finalizada","cancelada","cerrada","terminada","terminado"]);
        const recentEnded = allAuctions.filter((x) => endedStates.has(String(x.estado||"").toLowerCase())).sort((x,y) => Date.parse(y.fecha_fin||y.created_at||0)-Date.parse(x.fecha_fin||x.created_at||0)).slice(0,5);
        const auctions = [...allAuctions.filter((x) => !endedStates.has(String(x.estado||"").toLowerCase())), ...recentEnded];
        const offers = state._auctionOffers || [];
        const section = state._auctionSection || "configuracion";
        const analysisRows = [];
        for (const auction of auctions) {
          const product = products.find((p) => String(p.id) === String(auction.producto_id));
          const people = auctionRankedParticipants(auction.id);
          const best = people[0];
          const status = String(auction.estado || "");
          const statusText = status === "activa" ? "En vivo" : status === "programada" ? "Programada" : status === "borrador" ? "Borrador" : status === "cancelada" ? "Cancelada" : "Terminada";
          const title = auction.titulo || product?.descripcion || "Subasta";
          const closeDate = auction.fecha_fin ? new Date(auction.fecha_fin).toLocaleString() : "—";
          analysisRows.push(`<button type="button" class="auction-analysis-auction-card" data-auction-analysis-open="${esc(auction.id)}"><span class="auction-analysis-card-top"><strong>${esc(title)}</strong><span class="auction-analysis-open-label">Ver candidatos →</span></span><span class="auction-analysis-card-meta"><span>${people.length} participante(s)</span><span>${statusText}</span><span>Cierra: ${esc(closeDate)}</span></span><span class="auction-analysis-card-best"><span>Oferta más alta</span><b>${best ? panelMoney(auction.moneda, best.amount) : "Sin ofertas"}</b></span></button>`);
        }
                const submenu = `<nav class="account-tabs auction-submenu" role="tablist"><button type="button" class="${section==="configuracion"?"active":""}" data-auction-section="configuracion" role="tab" aria-selected="${section==="configuracion"}">Configuración</button><button type="button" class="${section==="analisis"?"active":""}" data-auction-section="analisis" role="tab" aria-selected="${section==="analisis"}">Análisis</button></nav><div class="auction-alert-toggle-row"><button type="button" class="action auction-alert-toggle ${state._auctionAlertSoundEnabled?"is-active":""}" data-auction-alert-toggle aria-pressed="${Boolean(state._auctionAlertSoundEnabled)}">${state._auctionAlertSoundEnabled?"🔔 Aviso sonoro activo":"🔕 Activar aviso sonoro"}</button></div>`;
        if (section === "analisis") {
          const selectedAuction=auctions.find(x=>String(x.id)===String(state._auctionAnalysisSelected));
          if (selectedAuction) {
            const product=products.find(p=>String(p.id)===String(selectedAuction.producto_id));
            const people=auctionRankedParticipants(selectedAuction.id);
            const tableRows=people.map((person)=>{const digits=String(person.phone||"").replace(/\D/g,"");const wa=digits?`https://wa.me/${digits.length===9?"51":""}${digits}`:"";return `<tr class="${person.rank===1?"auction-rank-winner":""}"><td><b>${person.rank}.</b>${person.rank===1?" Ganador":""}</td><td>${esc(person.name)}</td><td>${wa?`<a href="${wa}" target="_blank" rel="noopener">${esc(person.phone)}</a>`:"—"}</td><td>${panelMoney(selectedAuction.moneda,person.amount)}</td><td>${esc(person.payment)}</td><td>${esc(person.when)}</td><td>${esc(person.created?new Date(person.created).toLocaleString():"—")}</td></tr>`;}).join("");
            return `<div class="form auction-admin"><div class="card" style="padding:12px;margin:0"><h4 style="margin:0 0 5px">Subasta: ${esc(selectedAuction.titulo||product?.descripcion||"Subasta")}</h4><p style="margin:0;font-size:11px">Participantes ordenados por el último monto registrado. Si el primero no acepta, puedes contactar a los siguientes.</p></div>${submenu}<div class="auction-analysis-actions"><button type="button" class="action" data-auction-analysis-back>Volver al análisis</button><button type="button" class="action" data-auction-analysis-refresh>Actualizar</button><button type="button" class="submit" data-auction-share="${esc(selectedAuction.id)}">Compartir PDF</button></div><h4 class="auction-analysis-candidates-title">Candidatos y últimos montos</h4><div style="overflow:auto"><table class="auction-analysis-table" style="width:100%;border-collapse:collapse;min-width:760px"><thead><tr>${["Puesto","Nombre","Teléfono","Último monto","Forma de pago","Cuándo pagará","Fecha de oferta"].map(h=>`<th style="text-align:left;padding:8px;border-bottom:1px solid #334155">${h}</th>`).join("")}</tr></thead><tbody>${tableRows||`<tr><td colspan="7" style="padding:12px">Aún no hay participantes.</td></tr>`}</tbody></table></div></div>`;
          }
          return `<div class="form auction-admin"><div class="card" style="padding:12px;margin:0"><h4 style="margin:0 0 5px">Análisis de subastas</h4><p style="margin:0;font-size:11px">Selecciona una subasta para revisar el ranking y los montos de sus participantes.</p></div>${submenu}<button type="button" class="action" data-auction-analysis-refresh>Actualizar análisis</button><div class="auction-analysis-auction-list">${analysisRows.join("")||`<p class="message">Aún no hay subastas registradas.</p>`}</div></div>`;
        }
        const statusLabel = { borrador: "Borrador", programada: "Programada", activa: "Activa", finalizada: "Finalizada", cancelada: "Cancelada" };
        const rows = auctions.length ? auctions.map((x) => {
          const product = products.find((p) => String(p.id) === String(x.producto_id));
          const bids = offers.filter((o) => String(o.subasta_id) === String(x.id));
          const latestBids=auctionLatestParticipants(x.id);
          const highest = bids.reduce((m, o) => Math.max(m, Number(o.monto || 0)), Number(x.precio_inicial || 0));
          return `<article class="card auction-admin-card" style="padding:12px;margin:0">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><div><b>${esc(x.titulo || product?.descripcion || "Subasta")}</b><small style="display:block;opacity:.75">${esc(product?.descripcion || "Producto")} · ${esc(statusLabel[x.estado] || x.estado)}</small></div>
            <strong>${panelMoney(x.moneda,highest)}</strong></div>
            <p style="font-size:11px;margin:8px 0">${latestBids.length} participante(s) · Cierra: ${esc(new Date(x.fecha_fin).toLocaleString())}</p>
            <div class="auction-admin-actions">${["borrador","programada"].includes(x.estado)?`<button type="button" class="action" data-auction-edit="${esc(x.id)}">Editar</button>`:""}
            ${x.estado==="borrador"?`<button type="button" class="action" data-auction-state="programada" data-auction-id="${esc(x.id)}">Publicar</button>`:""}
            ${["programada","activa"].includes(x.estado)?`<button type="button" class="action" data-auction-state="finalizada" data-auction-id="${esc(x.id)}">Cerrar ahora</button><button type="button" class="action" data-auction-state="cancelada" data-auction-id="${esc(x.id)}">Cancelar</button>`:""}
            ${x.estado==="borrador"?`<button type="button" class="action" data-auction-delete="${esc(x.id)}">Eliminar borrador</button>`:""}</div>
            ${x.estado==="finalizada" && bids.length ? (() => { const winner=[...bids].sort((a,b)=>Number(b.monto)-Number(a.monto)||new Date(a.created_at)-new Date(b.created_at))[0]; let tel=String(winner.comprador?.telefono||winner.datos_participante?.telefono||winner.datos_participante?.tel||"").replace(/\D/g,""); if(tel.length===9)tel=`51${tel}`; const msg=encodeURIComponent(`Hola ${winner.comprador?.nombre||winner.datos_participante?.nombre||""}, ganaste la subasta ${x.titulo||product?.descripcion||""}. Tu oferta fue ${panelMoney(x.moneda,winner.monto)}. Coordina el pago y entrega por este medio.`); return `<div class="card auction-winner" style="padding:10px;margin:8px 0 0"><b>Ganador: ${esc(winner.comprador?.nombre||winner.datos_participante?.nombre||"Participante")}</b><span style="display:block">${panelMoney(x.moneda,winner.monto)}</span>${tel?`<a class="action" target="_blank" rel="noopener" href="https://wa.me/${tel}?text=${msg}">Contactar por WhatsApp</a>`:"<small>El participante no registró teléfono para WhatsApp.</small>"}</div>`; })() : ""}
            ${latestBids.length?`<details class="auction-offers"><summary>Participantes y último monto (${latestBids.length})</summary><div class="form">${latestBids.map((o)=>{const values=Object.entries(o.datos_participante||{});const get=(pattern)=>{const pair=values.find(([key])=>pattern.test(key));return pair?pair[1]:""};const name=o.comprador?.nombre||get(/nombre|name/i)||"Participante";const phone=o.comprador?.telefono||get(/tel|celular|phone/i)||"";const digits=String(phone).replace(/\D/g,"");const wa=digits?`https://wa.me/${digits.length===9?"51":""}${digits}`:"";return `<div class="card" style="padding:9px;margin:0"><b>${esc(name)}</b> · ${panelMoney(x.moneda,o.monto)}<small style="display:block;opacity:.85">${wa?`<a href="${wa}" target="_blank" rel="noopener">${esc(phone)} · WhatsApp</a>`:esc(phone||"Sin teléfono")}</small></div>`}).join("")}</div></details>`:""}
          </article>`;
        }).join("") : (state._auctionsLoaded ? '<p class="message">Todavía no has creado subastas.</p>' : '<p class="message">Cargando tus subastas…</p>');
        const edit = state._auctionEditing || null;
        const defaultFields = [{ key: "nombre", label: "Nombre", tipo: "text", obligatorio: true }, { key: "telefono", label: "Teléfono", tipo: "tel", obligatorio: true }, { key: "forma_pago", label: "Forma de pago", tipo: "select", opciones: ["Yape", "Plin", "Efectivo", "Transferencia"], obligatorio: true }, { key: "cuando_paga", label: "¿Cuándo realizarías el pago?", tipo: "text", obligatorio: true }];
        const formFields = edit?.campos_participacion || defaultFields;
        return `<div class="form auction-admin">
          <div class="card" style="padding:12px;margin:0"><h4 style="margin:0 0 5px">Subastas</h4><p style="margin:0;font-size:11px">Elige un producto existente, fija el precio y configura los datos que pedirás a cada participante.</p></div>
          ${submenu}
          ${products.length?`<form id="auction-admin-form" class="form card" style="padding:12px;margin:0">
            <input type="hidden" name="id" value="${esc(edit?.id || "")}">
            <div class="field"><label>Producto</label><select name="producto_id" required><option value="">Selecciona producto</option>${products.map((p)=>`<option value="${esc(p.id)}" ${String(p.id)===String(edit?.producto_id)?"selected":""}>${esc(p.descripcion)}</option>`).join("")}</select></div>
            <div class="field"><label>Título (opcional)</label><input name="titulo" value="${esc(edit?.titulo || "")}" placeholder="Subasta del producto"></div>
            <div class="field"><label>Descripción (opcional)</label><textarea name="descripcion" rows="2">${esc(edit?.descripcion || "")}</textarea></div>
            <div class="field"><label>Información y condiciones de la subasta</label><textarea name="informacion" rows="4" maxlength="4000" placeholder="Escribe las condiciones, forma de entrega, reglas o información del producto">${esc(edit?.informacion || "")}</textarea></div>
            <div class="field"><label>Foto o video del producto (opcional, JPG/PNG/MP4/WebM/MOV, máx. 50 MB)</label><input name="video_subasta" type="file" accept="image/jpeg,image/png,video/mp4,video/webm,video/quicktime"><small>${edit?.video_url?`Archivo actual: <a href="${esc(edit.video_url)}" target="_blank" rel="noopener">ver archivo</a>`:"Puedes subir una foto JPG/PNG o un video."}</small></div>
            <div class="grid2"><div class="field"><label>Precio inicial</label><input name="precio_inicial" type="number" min="0.01" step="0.01" required value="${esc(edit?.precio_inicial ?? "")}"></div><div class="field"><label>Incremento mínimo</label><input name="incremento_minimo" type="number" min="0.01" step="0.01" required value="${esc(edit?.incremento_minimo ?? "1")}"></div><div class="field"><label>Cantidad a subastar (productos)</label><input name="cantidad_producto" type="number" min="1" step="1" value="${esc(edit?.cantidad_producto ?? "1")}"></div></div>
            <div class="grid2"><div class="field"><label>Inicio</label><input name="fecha_inicio" type="datetime-local" required value="${esc(edit?new Date(new Date(edit.fecha_inicio).getTime()-new Date(edit.fecha_inicio).getTimezoneOffset()*60000).toISOString().slice(0,16):"")}"></div><div class="field"><label>Cierre</label><input name="fecha_fin" type="datetime-local" required value="${esc(edit?new Date(new Date(edit.fecha_fin).getTime()-new Date(edit.fecha_fin).getTimezoneOffset()*60000).toISOString().slice(0,16):"")}"></div></div>
            <div class="grid2"><div class="field"><label>Moneda</label><select name="moneda"><option value="PEN" ${!edit||edit.moneda==="PEN"?"selected":""}>PEN · Soles</option><option value="USD" ${edit?.moneda==="USD"?"selected":""}>USD · Dólares</option></select></div><div class="field"><label>Estado</label><select name="estado"><option value="borrador" ${!edit||edit.estado==="borrador"?"selected":""}>Borrador</option><option value="programada" ${edit?.estado==="programada"?"selected":""}>Publicar / programar</option></select></div></div>
            <div><b>Datos para participar</b><p style="font-size:11px;margin:4px 0 8px">Nombre y teléfono vienen como campos obligatorios. Puedes añadir, quitar o cambiar campos.</p><div id="auction-fields" class="form">${formFields.map((f)=>auctionFieldEditor(f)).join("")}</div><button type="button" class="action" id="auction-add-field">+ Agregar campo</button></div>
            <div class="auction-admin-actions"><button class="submit" type="submit">${edit?"Guardar cambios":"Crear subasta"}</button>${edit?'<button class="action" type="button" id="auction-cancel-edit">Cancelar edición</button>':""}</div>
          </form>`:'<p class="message">Agrega primero un producto activo al catálogo en la pestaña Carrito.</p>'}
          <div class="auction-admin-actions"><h4 style="margin:0">Tus subastas</h4><button type="button" class="action" id="auction-refresh">Actualizar</button></div><div id="auction-admin-list" class="form">${rows}</div>
        </div>`;
      }
      function accountTab(tab) {
        const a = state.account || {},
          c = a.client || {},
          isBusiness = String(c.tipo_perfil || "").toUpperCase() === "NEGOCIO";
        if (tab === "subastas") return auctionManagementMarkup();
        const workspace = state._workspace || { notices: [], games: [], prizes: [], contacts: [], menu_actions: [] };
        if (tab === "avisos") {
          const notices = workspace.notices || [];
          const adCount = notices.filter((n) => ["publicidad","programado"].includes(String(n.tipo||""))).length;
          const noticeCards = notices.filter((n)=>String(n.tipo||"")==="cerrado").map((n) => `<article class="card workspace-card"><b>${esc(n.titulo || n.tipo)}</b><p>${esc(n.contenido || "")}</p><small>${esc(n.tipo)} · ${esc(n.posicion)} · ${n.activo ? "Activo" : "Pausado"}</small><div class="grid2"><span>${esc(n.fecha_inicio || "Sin fecha de inicio")}</span><span>${esc(n.fecha_fin || "Sin fecha de fin")}</span></div><div class="grid2"><button type="button" class="action" data-notice-edit="${esc(n.id)}">Editar</button>${n.tipo==="cerrado"?`<label class="checkline"><input type="checkbox" data-notice-toggle="${esc(n.id)}" ${n.activo?"checked":""}> Negocio cerrado</label>`:""}<button type="button" class="action danger" data-notice-delete="${esc(n.id)}">Eliminar aviso</button></div></article>`).join("");
          return `<div class="form workspace-module"><header class="card"><h3>Avisos y publicidad</h3><p>Programa cierres, mensajes y anuncios con foto o video. El espacio publicitario aparece en la portada del perfil.</p></header>
            <form id="workspace-notice-form" class="card form"><input type="hidden" name="id"><h4>Crear aviso · ${adCount}/10 publicidades</h4>
              <nav class="wp-subtabs" id="notice-tabs" aria-label="Secciones de avisos"><button type="button" class="${(state.noticeSection||"aviso")==="cerrado"?"active":""}" data-notice-section="cerrado">Abierto / cerrado</button><button type="button" class="${(state.noticeSection||"aviso")==="aviso"?"active":""}" data-notice-section="aviso">Avisos</button></nav><input type="hidden" name="tipo" data-notice-kind value="programado"><div data-notice-ad-only><div data-notice-items data-notice-records="${esc(JSON.stringify(notices.filter((n)=>["publicidad","programado"].includes(String(n.tipo||"")))))}"></div><button type="button" class="action" data-notice-add style="display:block;width:min(100%,320px);margin:14px auto">＋ Añadir otro aviso</button></div><div class="field" data-notice-title data-notice-closed-only><label>Título / etiqueta</label><input name="titulo" placeholder="Promoción del día"></div>
              <div class="field" data-closed-area hidden><label>Mostrar franja de cierre en</label><select name="area_cierre"><option value="portada">Portada (primera pantalla)</option><option value="subastas">Subastas</option><option value="chat">IA / chat</option><option value="products">Productos y servicios</option></select></div>
              <div class="field" data-notice-closed-only><label>Mensaje de cierre</label><textarea name="contenido" placeholder="Escribe el mensaje que se muestra al cerrar"></textarea></div>
              <div class="grid2" data-notice-advanced data-notice-not-closed><div class="field"><label>Posición</label><select name="posicion"><option value="portada">Portada</option><option value="subastas">Subastas</option><option value="chat">Chat IA</option><option value="products">Productos / servicios</option><option value="valoraciones">Opiniones</option><option value="questions">Preguntas</option><option value="gallery">Medios</option><option value="calendario">Calendario</option><option value="info">Información</option><option value="subasta_publicidad">Espacio publicitario de subasta</option></select></div><div class="field"><label>Tiempo visible (segundos)</label><input name="duracion_segundos" type="number" min="1" max="300" value="8"></div></div>
              <label data-notice-closed-only style="display:flex;gap:8px;align-items:center;font-weight:800;margin:10px 0"><input type="checkbox" name="programar"> Programar fechas de inicio y fin</label><div class="grid2" data-notice-schedule data-notice-closed-only hidden><div class="field"><label>Empieza</label><input name="fecha_inicio" type="datetime-local" disabled></div><div class="field"><label>Termina</label><input name="fecha_fin" type="datetime-local" disabled></div></div>
              <style>.wp-switch{display:flex;align-items:center;gap:12px;padding:12px;min-height:52px;width:100%;box-sizing:border-box;flex:none;border-radius:14px;background:#111827;border:1px solid #334155;cursor:pointer}.wp-switch input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}.wp-switch span[data-switch-track]{width:48px;height:26px;border-radius:99px;background:#16a34a;position:relative;transition:.2s;flex:none}.wp-switch span[data-switch-track]:after{content:"";position:absolute;width:20px;height:20px;left:3px;top:3px;border-radius:50%;background:white;transition:.2s}.wp-switch input:checked+span[data-switch-track]{background:#ef4444}.wp-switch input:checked+span[data-switch-track]:after{transform:translateX(22px)}</style><label class="wp-switch"><input name="activo" type="checkbox" checked><span data-switch-track></span><strong data-notice-active-label>Negocio cerrado · franja visible</strong></label><input type="hidden" name="intervalo_minutos" value="0"><input type="hidden" name="destino_tipo" value="whatsapp"><input type="hidden" name="enlace_destino" value="">
              <div class="grid2" data-notice-advanced data-notice-not-closed><label class="field">Ancho del aviso · <output data-notice-width-value>212 px</output><input name="ancho_px" type="range" min="120" max="220" step="5" value="212" style="width:100%;accent-color:#a855f7"></label><label class="field">Alto del aviso · <output data-notice-height-value>86 px</output><input name="alto_px" type="range" min="60" max="320" step="5" value="86" style="width:100%;accent-color:#a855f7"></label></div><input type="hidden" name="pos_x" value="50"><input type="hidden" name="pos_y" value="78"><div class="card workspace-preview" data-preview-position="espacio_publicitario"><b>Vista previa móvil · arrastra el aviso a su posición</b><div data-notice-stage style="position:relative;width:min(100%,240px);height:360px;margin:10px auto;border:5px solid #334155;border-radius:28px;background:linear-gradient(#0b1220,#08111e);overflow:hidden"><div data-notice-drag style="position:absolute;left:50%;top:78%;transform:translate(-50%,-50%);width:88%;height:24%;border:2px dashed #a855f7;border-radius:8px;background:#a855f733;display:grid;place-items:center;color:#c4b5fd;font-size:11px;font-weight:800;text-align:center;touch-action:none;cursor:grab" aria-label="Tamaño y posición del espacio publicitario">ESPACIO PARA PUBLICIDAD</div></div><div data-notice-style><div class="grid2"><div class="field"><label>Color del texto</label><input name="texto_color" type="color" value="#ffffff"></div><div class="field"><label>Color del fondo</label><input name="fondo_color" type="color" value="#ef4444"></div></div><div class="grid2"><div class="field"><label>Transparencia (%)</label><input name="opacidad" type="number" min="10" max="100" value="90"></div><div class="field"><label>Tamaño del texto</label><input name="tamano_texto" type="number" min="12" max="32" value="16"></div></div></div><small>Arrastra el mensaje para seleccionar dónde se mostrará. La imagen publicitaria se verá en su ubicación final, no en este editor.</small></div>
              <button class="submit">Añadir aviso</button>
            </form><h4 data-notice-saved-heading hidden>Avisos guardados</h4><div class="workspace-list" data-notice-saved-list hidden>${noticeCards || '<p class="message">Aún no hay avisos creados.</p>'}</div></div>`;
        }
        if (tab === "juegos") {
          const games = workspace.games || [];
          const selected = games.find((g) => String(g.id) === String(state._workspaceGameEdit)) || null;
          const selectedPrizes = selected ? workspace.prizes.filter((p) => String(p.juego_id) === String(selected.id)) : [];
          return `<div class="form workspace-module"><header class="card"><h3>Juegos</h3><p>Configura una ruleta y sus premios. El resultado se calcula en el servidor.</p></header>
            <form id="workspace-game-form" class="card form"><input type="hidden" name="id" value="${esc(selected?.id || "")}">
              <div class="field"><label>Nombre del juego</label><input name="nombre" value="${esc(selected?.nombre || "Ruleta de premios")}" required></div>
              <div class="field"><label>Instrucciones</label><textarea name="instrucciones">${esc(selected?.instrucciones || "")}</textarea></div>
              <label class="checkline"><input name="activo" type="checkbox" ${selected?.activo ? "checked" : ""}> Publicar juego</label>
              <div class="grid2"><div class="field"><label>Fecha de inicio</label><input name="fecha_inicio" type="datetime-local" value="${esc(selected?.fecha_inicio ? new Date(selected.fecha_inicio).toISOString().slice(0,16) : "")}"></div><div class="field"><label>Fecha de fin</label><input name="fecha_fin" type="datetime-local" value="${esc(selected?.fecha_fin ? new Date(selected.fecha_fin).toISOString().slice(0,16) : "")}"></div></div>
              <div class="field"><label>Opciones de la ruleta</label><textarea name="premios_json" rows="8" style="display:none">${esc(JSON.stringify(selectedPrizes.map(({id,juego_id,created_at,orden,...p})=>p),null,2))}</textarea><p>Añade premios con nombre e imagen opcional. Puedes quitar las opciones que no quieras.</p><div data-wheel-editor></div><button type="button" class="action" data-wheel-add>Añadir opción</button><div style="display:grid;place-items:center;padding:16px"><div data-wheel-preview style="width:min(86vw,340px);aspect-ratio:1;border-radius:50%;border:5px solid #e2e8f0;background:#1e293b;position:relative;overflow:hidden;box-shadow:0 8px 28px #0008"></div></div><small>Tipo, valor, moneda y stock existentes se conservan al cambiar el nombre o imagen.</small><details><summary>IDs de tus productos/servicios</summary><div class="workspace-list">${(state.account?.products||[]).map(p=>`<small>${esc(p.id)} · ${esc(p.descripcion||p.nombre)} (${esc(p.tipo||"producto")})</small>`).join("")||"<small>Agrega primero productos en Productos/servicios.</small>"}</div></details></div>
              <button class="submit">Guardar juego</button>${selected ? '<button type="button" class="action" data-game-new>Crear otro juego</button>' : ""}
            </form><h4>Juegos creados</h4><div class="workspace-list">${games.map(g=>`<div class="card workspace-row" style="display:flex;align-items:center;justify-content:space-between;gap:8px"><button type="button" class="action" style="flex:1;text-align:left" data-game-edit="${esc(g.id)}"><b>${esc(g.nombre)}</b><span>${g.activo?"Publicado":"En borrador"}</span></button><button type="button" class="action danger" data-game-delete="${esc(g.id)}">Eliminar</button></div>`).join("") || '<p class="message">Aún no hay juegos.</p>'}</div>
            <h4>Premios y participantes</h4><div class="workspace-table-wrap"><table class="workspace-table"><thead><tr><th>Nombre</th><th>Teléfono</th><th>Premio</th><th>Estado</th><th></th></tr></thead><tbody>${(workspace.attempts||[]).map(item=>{const phone=String(item.telefono||"").replace(/\D/g,"");const wa=phone?`https://wa.me/${phone.length===9?"51":""}${phone}`:"";return `<tr><td>${esc(item.nombre)}</td><td>${wa?`<a href="${wa}" target="_blank" rel="noopener">${esc(phone)}</a>`:"—"}</td><td>${esc(item.resultado?.nombre||"Premio")}</td><td>${esc(item.estado)}</td><td>${item.estado==="pendiente"?`<button type="button" class="action" data-game-attempt-done="${esc(item.id)}">Marcar entregado</button>`:""}</td></tr>`}).join("")||'<tr><td colspan="5">Aún no hay intentos.</td></tr>'}</tbody></table></div></div>`;
        }
        if (tab === "base_datos") {
          const contacts = workspace.contacts || [];
          return `<div class="form workspace-module"><header class="card"><h3>Base de datos de contactos</h3><p>Registros de personas que participaron en subastas, hicieron pedidos, jugaron o dejaron sus datos.</p></header>
            <form id="workspace-contacts-search" class="form"><input name="q" placeholder="Buscar nombre, teléfono o correo"></form>
            <div class="grid2" style="margin:8px 0 12px"><button type="button" class="action" data-contacts-search>Buscar</button><button type="button" class="action" data-contacts-refresh>Actualizar</button><button type="button" class="action" data-contacts-pdf>Extraer información en PDF</button><button type="button" class="action danger" data-contact-delete-selected>Borrar seleccionados</button></div>
            <div class="workspace-table-wrap"><table class="workspace-table"><thead><tr><th><input type="checkbox" data-contact-select-all aria-label="Seleccionar todos"></th><th>Nombre</th><th>Teléfono</th><th>Correo</th><th>Origen</th><th>Última actividad</th></tr></thead><tbody>${contacts.map(c=>{const phone=String(c.telefono||"").replace(/\D/g,"");const wa=phone?`https://wa.me/${phone.length===9?"51":""}${phone}`:"";return `<tr><td><input type="checkbox" data-contact-select data-contact-id="${esc(c.id_origen||"")}" data-contact-table="${esc(c.tabla_origen||"")}" ${c.id_origen&&c.tabla_origen?"":"disabled"} aria-label="Seleccionar registro"></td><td>${esc(c.nombre||"—")}</td><td>${wa?`<a href="${wa}" target="_blank" rel="noopener">${esc(c.telefono)}</a>`:"—"}</td><td>${esc(c.correo||"—")}</td><td>${esc(c.fuente||"—")}</td><td>${esc(c.ultima_interaccion||"")}</td></tr>`}).join("") || '<tr><td colspan="6">Todavía no hay contactos registrados.</td></tr>'}</tbody></table></div>
          </div>`;
        }
        const links = (a.links || [])
          .map((x) => x.url || x.valor_enlace || "")
          .filter(Boolean)
          .join("\n");
        const questions = a.questions || [];
        const styleExtra = (() => {
          try {
            if (String(c.estilo_marco || "").startsWith("{")) return JSON.parse(c.estilo_marco);
          } catch (_) {}
          return {};
        })();
        if (tab === "presentacion" && !isBusiness) {
          const buttons = Array.isArray(styleExtra.botones_presentacion) && styleExtra.botones_presentacion.length ? styleExtra.botones_presentacion : [{id:"experiencia",titulo:"Experiencia",tipo:"experiencia",ubicacion:"portada",x:50,y:34,fondo:"#2563eb",texto:"#ffffff"},{id:"estudios",titulo:"Estudios",tipo:"estudios",ubicacion:"portada",x:50,y:50,fondo:"#7c3aed",texto:"#ffffff"}];
          const coverImage=String(state.account?.urlfoto||""); const stage = `<div class="card" style="margin:12px 0"><b>Vista previa del celular</b><div data-presentation-stage style="position:relative;width:240px;height:420px;margin:12px auto;border:5px solid #334155;border-radius:28px;background:${coverImage?`linear-gradient(#07101e22,#020617aa),url(${esc(coverImage)}) center/cover`:`linear-gradient(145deg,#0f172a,#020617)`};overflow:hidden"><div style="position:absolute;top:14px;left:10px;right:10px;z-index:2;display:flex;justify-content:space-around;gap:5px;padding:10px 6px;border:1px solid #ffffff44;border-radius:18px;background:#020617dd;color:white;font-size:7px;font-weight:800"><span>PERFIL</span><span>PREGUNTAR</span><span>PREGUNTAS</span><span>EXPERIENCIA</span><span>INFORMACIÓN</span></div>${buttons.map((b,i)=>`<button type="button" data-presentation-drag="${i}" style="position:absolute;left:${Number(b.x||50)}%;top:${Number(b.y||46+i*18)}%;transform:translate(-50%,-50%);background:${esc(b.fondo||"#2563eb")};color:${esc(b.texto||"#ffffff")};border:2px solid ${esc(b.borde||"#ffffff")};border-radius:${b.forma==="pill"?"999px":b.forma==="circle"?"50%":b.forma==="square"?"0px":b.forma==="rect"?"6px":"12px"};padding:8px 12px;white-space:nowrap;z-index:3">${esc(b.titulo||"Botón")}</button>`).join("")}<div style="position:absolute;left:12px;right:12px;bottom:14px;padding:12px;text-align:center;border-radius:16px;background:#020617;color:white;font-size:12px;font-weight:800">Preguntar</div></div><small>Arrastra los botones sobre el perfil para definir su posición.</small></div>`;
           const rows = [0,1].map(i=>{const b=buttons[i]||{};return `<article class="card" data-presentation-row="${i}"><h4>${i===0?"Experiencia":"Estudios"}</h4><div class="field"><label>Orden de aparición</label><select data-pres-order><option value="1" ${(Number(b.orden)||i+1)===1?"selected":""}>Primero</option><option value="2" ${(Number(b.orden)||i+1)===2?"selected":""}>Segundo</option></select></div><div class="field"><label>Texto del botón</label><input data-pres-title value="${esc(b.titulo||(i===0?"Experiencia":"Estudios"))}"></div><div class="field"><label>Mostrar en</label><select data-pres-location><option value="portada" ${!b.ubicacion||b.ubicacion==="portada"?"selected":""}>Portada</option><option value="experience" ${b.ubicacion==="experience"?"selected":""}>Sección Experiencia</option><option value="info" ${b.ubicacion==="info"?"selected":""}>Sección Información</option></select></div><div class="field"><label>Imagen del botón (PNG/JPG/GIF)</label><input type="file" data-pres-image accept="image/png,image/jpeg,image/gif"><input type="url" data-pres-image-url value="${esc(b.imagen||"")}" placeholder="https://… o ruta de imagen (PNG, JPG o GIF)" aria-label="Enlace de imagen del botón"></div><div class="grid2"><label>Fondo<input type="color" data-pres-bg value="${esc(b.fondo||"#2563eb")}"></label><label>Texto<input type="color" data-pres-text value="${esc(b.texto||"#ffffff")}"></label><label>Borde<input type="color" data-pres-border value="${esc(b.borde||"#ffffff")}"></label></div><div class="field"><label>Forma</label><select data-pres-shape><option value="rounded" ${!b.forma||b.forma==="rounded"?"selected":""}>Redondeado</option><option value="rect" ${b.forma==="rect"?"selected":""}>Rectángulo</option><option value="square" ${b.forma==="square"?"selected":""}>Cuadrado</option><option value="pill" ${b.forma==="pill"?"selected":""}>Pastilla</option><option value="circle" ${b.forma==="circle"?"selected":""}>Circular</option></select></div><input type="hidden" data-pres-x value="${Number(b.x||50)}"><input type="hidden" data-pres-y value="${Number(b.y||30+i*18)}"></article>`;}).join("");
          return `<form id="presentation-buttons-form" class="form"><h3>Botones de presentación</h3><p>Agrega accesos para abrir Experiencia o Estudios en una tarjeta con botón de cierre.</p><label class="checkline"><input type="checkbox" data-pres-enabled ${styleExtra.botones_presentacion_activo!==false?"checked":""}> Mostrar botones de presentación en el CV personal</label>${stage}<div class="form">${rows}</div><button class="submit">Guardar botones</button></form>`;
        }
        const posKey = (f) => {
          const p = String(f.posicion_navegacion || f.tipo_menu || "").toLowerCase();
          if (p.includes("inferior") || p.includes("bottom")) return "bottom";
          if (p.includes("lateral_izquierda") || p.includes("left")) return "left";
          if (p.includes("lateral_derecha") || (p.includes("right") && !p.includes("float"))) return "right";
          if (p.includes("flot") || p.includes("float")) return "float";
          return "top";
        };

        if (tab === "qr") {
          const code = c.codigo_cliente || "";
          const url = c.activo ? publicProfileUrl(code) : "";
          const visitasN = Number(c.visitas_total != null ? c.visitas_total : state._visitasCount || 0);
          return `<div class="form">
            <div class="visitas-glow" id="visitas-perfil-box" style="text-align:center;padding:20px 12px 18px;margin:0 auto 18px;width:100%;box-sizing:border-box;border-radius:18px;background:radial-gradient(ellipse at center,#0ea5e944 0%,#0b1220 72%);border:1px solid #22d3ee55">
              <div class="visitas-label" style="display:block;text-align:center;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#a5f3fc;margin:0 0 8px">Visitas a tu página</div>
              <div class="visitas-num" id="visitas-perfil-num" style="display:block;text-align:center;font-size:48px;font-weight:900;line-height:1.1;color:#67e8f9;text-shadow:0 0 10px #22d3ee,0 0 28px #06b6d4,0 0 48px #0891b2aa">${visitasN}</div>
            </div>
            <p>Tu QR y enlace público.</p>${
            url
              ? `<div class="qr-box"><img alt="QR" id="qr-image" src="${qrImgUrl(url)}"><p class="link-copy" id="qr-link-text">${esc(url)}</p>
                <div class="card-list" style="gap:8px">
                  <button type="button" class="submit" id="copy-qr-link">Compartir enlace</button>
                  <a class="action primary" id="open-qr-page" href="${esc(url)}" target="_blank" rel="noopener" style="text-align:center;text-decoration:none;display:flex;align-items:center;justify-content:center;min-height:44px">Abrir página</a>
                  <a class="action" id="download-qr" href="${qrImgUrl(url)}&download=1" download="qr-${esc(code)}.jpg" target="_blank" rel="noopener" style="text-align:center;text-decoration:none;display:flex;align-items:center;justify-content:center;min-height:44px">Descargar QR (JPG)</a>
                </div></div>`
              : `<p class="message">Tu cuenta aún no está activa. Cuando el admin active tu cuenta verás aquí el QR.</p>`
          }</div>`;
        }

        if (tab === "info") {
          return `<form id="profile-save-form" class="form">${isBusiness ? businessForm(c) : profileForm(c)}<button class="submit">Guardar información</button></form>`;
        }

        if (tab === "colors") {
          const fid = String(c.formato_id || "");
          const sub = state.formatSub || "home";
          const previews = (state.formats || []).map((f) => {
            const pk = posKey(f);
            const sel = String(f.id) === fid ? "selected" : "";
            return `<div class="format-preview ${sel}" data-format-id="${esc(f.id)}" role="button" tabindex="0"><div class="mini ${pk}"><span class="bar" style="background:${esc(f.color_principal || "#38bdf8")}"></span></div><b style="font-size:12px">${esc(f.nombre)}</b><br><small>${esc(f.descripcion || f.posicion_navegacion || "")}</small></div>`;
          }).join("");
          const back = `<button type="button" class="action" data-format-sub="home" style="width:100%;margin-bottom:12px">← Volver a Aspecto</button>`;
          const saveBtn = `<button class="submit" style="margin-top:14px">Guardar aspecto y colores</button>`;

          if (sub === "colores") {
            const section = state.colorSection || "menu";
            const sections = [["menu","Menú"],["botones","Botones"],["titulo","Título"],["texto","Texto"],["borde","Borde"]];
            const colorNav = `<nav class="wp-subtabs" id="colors-subtabs" aria-label="Secciones de colores">${sections.map(([id,label])=>`<button type="button" class="${section===id?"active":""}" data-color-section="${id}">${label}</button>`).join("")}</nav>`;
            const panel = (id, title, content) => `<section data-color-panel="${id}" ${section===id?"":"hidden"}><h4>${title}</h4>${content}</section>`;
            const bo=styleExtra.btnOrder||{}, slots=Array.isArray(bo.slots)?bo.slots:[bo.primary||"none",...(bo.secondary||[])];
            const hiddenSlots=[0,1,2,3,4,5].map((n)=>`<input type="hidden" name="btnSlot${n}" value="${esc(slots[n]||"none")}">`).join("")+`<input type="hidden" name="btnLayout" value="${esc(bo.layout||"1g2p")}">`;
            return `<form id="profile-save-form" class="form">${back}
              <h4>Colores y apariencia</h4><p style="font-size:12px;opacity:.82">Los datos y acciones siguen en sus secciones. Aquí ajustas color, tamaño, brillo y borde.</p>${colorNav}
              ${panel("menu","Apariencia del menú",`<div class="colors"><div class="field"><label>Letra seleccionada</label><input name="menuLetraSel" type="color" value="${esc(styleExtra.menuSel||"#041018")}"></div><div class="field"><label>Letra no seleccionada</label><input name="menuLetraNo" type="color" value="${esc(styleExtra.menuNo||"#e2e8f0")}"></div><div class="field"><label>Fondo del menú</label><input name="menuFondo" type="color" value="${esc(styleExtra.menuBg||"#06101b")}"></div></div><div class="field"><label>Tamaño de letra</label><select name="menuSize"><option value="11" ${String(styleExtra.menuSize)==="11"?"selected":""}>Pequeño</option><option value="13" ${!styleExtra.menuSize||String(styleExtra.menuSize)==="13"?"selected":""}>Normal</option><option value="15" ${String(styleExtra.menuSize)==="15"?"selected":""}>Grande</option><option value="17" ${String(styleExtra.menuSize)==="17"?"selected":""}>Muy grande</option></select></div>`)}
              ${panel("botones","Apariencia de los botones",`<div class="colors"><label style="display:flex;gap:8px;align-items:center;font-weight:800"><input type="checkbox" name="btn_blend" ${styleExtra.btn_blend===true||styleExtra.btn_blend==="true"||styleExtra.btn_blend===1?"checked":""}> Combinar colores con degradado</label><div class="field"><label>Color principal</label><input name="colorPrincipal" type="color" value="${esc(c.color_principal||"#38bdf8")}"></div><div class="field"><label>Color secundario</label><input name="colorSecundario" type="color" value="${esc(c.color_secundario||"#a78bfa")}"></div><div class="field"><label>Letra del botón</label><input name="btnLetra" type="color" value="${esc(styleExtra.btnLetra||"#ffffff")}"></div><div class="field"><label>Letra secundaria</label><input name="colorLetra2" type="color" value="${esc(styleExtra.letra2||"#e2e8f0")}"></div><div class="field"><label>Botón seleccionado</label><input name="colorBotonSel" type="color" value="${esc(styleExtra.btnSel||c.color_botones||c.color_principal||"#38bdf8")}"></div><div class="field"><label>Fondo de la app</label><input name="colorFondo" type="color" value="${esc(c.color_fondo||"#07101e")}"></div></div><div class="field"><label>Tamaño de letra de los botones</label><input type="range" name="btn_font_size" min="12" max="28" step="1" value="${Number(styleExtra.btn_font_size||15)}"></div>${hiddenSlots}`)}
              ${panel("titulo","Apariencia del título",`<div class="field"><label>Tipografía</label><select name="tipografia">${["system-ui","Georgia, serif","Trebuchet MS, sans-serif","Courier New, monospace","Impact, sans-serif","Verdana, sans-serif","Garamond, serif","Arial Black, sans-serif"].map((v)=>`<option value="${esc(v)}" ${String(styleExtra.font||"system-ui")===v?"selected":""}>${esc(v.split(",")[0])}</option>`).join("")}</select></div><div class="colors"><div class="field"><label>Color de relleno</label><input name="tituloFondo" type="color" value="${esc(styleExtra.tituloFondo||"#ffffff")}"></div><div class="field"><label>Contorno de letra</label><input name="tituloBorde" type="color" value="${esc(styleExtra.tituloBorde||"#38bdf8")}"></div><div class="field"><label>Brillo</label><input name="tituloSombra" type="color" value="${esc(styleExtra.tituloSombra||styleExtra.tituloBorde||"#38bdf8")}"></div></div><div class="field"><label>Grosor del contorno</label><input name="tituloBordeW" type="number" min="0" max="3" step="0.5" value="${esc(String(styleExtra.tituloBordeW??1))}"></div><div class="field"><label>Tamaño del título</label><select name="tituloSize">${[[28,"Normal"],[34,"Grande"],[42,"Muy grande"],[52,"Impacto"]].map(([v,l])=>`<option value="${v}" ${String(styleExtra.tituloSize||34)===String(v)?"selected":""}>${l}</option>`).join("")}</select></div>`)}
              ${panel("texto","Apariencia del texto",`<div class="colors"><div class="field"><label>Color del texto</label><input name="secColor" type="color" value="${esc(styleExtra.secColor||c.color_texto||"#f8fafc")}"></div><div class="field"><label>Borde de tarjetas</label><input name="secBorder" type="color" value="${esc(styleExtra.secBorder||"#38bdf8")}"></div><div class="field"><label>Brillo del texto</label><input name="secGlow" type="color" value="${esc(styleExtra.secGlow||"#38bdf8")}"></div><div class="field"><label>Fondo de tarjeta</label><input name="secBg" type="color" value="${esc(styleExtra.secBg||"#0b1220")}"></div></div><div class="field"><label>Tipografía</label><select name="secFont">${["system-ui","Georgia, serif","Arial, Helvetica, sans-serif","Impact, sans-serif","Garamond, serif","Trebuchet MS, sans-serif"].map(v=>`<option value="${esc(v)}" ${String(styleExtra.secFont||"system-ui")===v?"selected":""}>${esc(v.split(",")[0])}</option>`).join("")}</select></div><div class="field"><label>Tamaño del texto</label><select name="secSize">${[[16,"Normal"],[18,"Mediano"],[20,"Grande"],[24,"Muy grande"],[28,"Impacto"]].map(([v,l])=>`<option value="${v}" ${String(styleExtra.secSize||18)===String(v)?"selected":""}>${l}</option>`).join("")}</select></div><div class="field"><label>Tamaño del título de cada ítem</label><select name="secTitleSize">${[[18,"Normal"],[22,"Grande"],[26,"Muy grande"],[30,"Impacto"]].map(([v,l])=>`<option value="${v}" ${String(styleExtra.secTitleSize||22)===String(v)?"selected":""}>${l}</option>`).join("")}</select></div>`)}
              ${panel("borde","Borde de la aplicación",`<p>Personaliza el contorno brillante del perfil y el color del indicador de carga.</p><div class="colors"><div class="field"><label>Color del borde</label><input name="appBorderColor" type="color" value="${esc(styleExtra.appBorderColor||"#38bdf8")}"></div><div class="field"><label>Brillo del borde</label><input name="appBorderGlow" type="color" value="${esc(styleExtra.appBorderGlow||"#38bdf8")}"></div><div class="field"><label>Color de carga</label><input name="loaderColor" type="color" value="${esc(styleExtra.loaderColor||"#38bdf8")}"></div></div>`)}
              ${saveBtn}</form>`;
          }

          if (sub === "apertura") {
            const ap = styleExtra.apertura || {};
            const showMenu = ap.showMenu !== false && ap.showMenu !== "false";
            const showBotones = ap.showBotones !== false && ap.showBotones !== "false";
            const showChat = !!(ap.showChat === true || ap.showChat === "true" || ap.showChat === 1);
            const chatFirst = ap.chatFirst !== false && ap.chatFirst !== "false";
            const hideVideo = !!(ap.hideVideo === true || ap.hideVideo === "true");
            const videoMins = Number(ap.videoMins || 0) || 0;
            const showCart = ap.showCart !== false && ap.showCart !== "false";
            const openingMode = ap.modo || "clasica";
            const menuSlot = ap.menuSlot || "menu"; // menu | carrito | chat | none
            return `<form id="profile-save-form" class="form">${back}
              <h4>Apertura de tu WebPocket</h4>
              <p style="font-size:12px;opacity:.85;margin:0 0 12px">Define qué aparece al entrar. Si quitas menú o botones, puedes poner otras secciones en su lugar.</p>
              <div class="field"><label>Cómo abrirá tu perfil</label><select name="ap_modo">
                <option value="clasica" ${openingMode==="clasica"?"selected":""}>Clásica · título, foto o video y botones</option>
                <option value="ia" ${openingMode==="ia"?"selected":""}>Chat IA · abrir directamente la conversación</option>
                <option value="subastas" ${openingMode==="subastas"?"selected":""}>Subastas · abrir directamente las subastas activas</option>
              </select></div>
              <div class="card" style="margin-bottom:12px;padding:12px">
                <label style="display:flex;gap:10px;align-items:center;font-weight:800;margin:8px 0">
                  <input type="checkbox" name="ap_showMenu" ${showMenu ? "checked" : ""}> Mostrar menú de pestañas
                </label>
                <label style="display:flex;gap:10px;align-items:center;font-weight:800;margin:8px 0">
                  <input type="checkbox" name="ap_showBotones" ${showBotones ? "checked" : ""}> Mostrar botones principales
                </label>
                <label style="display:flex;gap:10px;align-items:center;font-weight:800;margin:8px 0">
                  <input type="checkbox" name="ap_showChat" ${showChat ? "checked" : ""}> Activar chat IA en portada
                </label>
                <label style="display:flex;gap:10px;align-items:center;font-weight:800;margin:8px 0">
                  <input type="checkbox" name="ap_chatFirst" ${chatFirst ? "checked" : ""}> Chat arriba y botones debajo
                </label>
                <p style="font-size:11px;opacity:.75;margin:4px 0 0">Si activas chat arriba, los botones que configuraste en Aspecto → Botones se muestran debajo del chat.</p>
                <label style="display:flex;gap:10px;align-items:center;font-weight:800;margin:8px 0">
                  <input type="checkbox" name="ap_hideVideo" ${hideVideo ? "checked" : ""}> Ocultar video/foto principal
                </label>
                ${String(c.tipo_perfil || "").toUpperCase() === "NEGOCIO" ? `<label style="display:flex;gap:10px;align-items:center;font-weight:800;margin:8px 0"><input type="checkbox" name="ap_showCart" ${showCart ? "checked" : ""}> Mostrar carrito flotante en portada, productos y chat</label><small style="display:block;opacity:.75;margin-left:28px">El carrito se oculta siempre dentro de Subastas.</small>` : ""}
              </div>
              <div class="field"><label>Si no hay menú, en esa zona mostrar</label>
                <select name="ap_menuSlot">
                  <option value="menu" ${menuSlot==="menu"?"selected":""}>Menú normal</option>
                  <option value="carrito" ${menuSlot==="carrito"?"selected":""}>Botón carrito / total</option>
                  <option value="chat" ${menuSlot==="chat"?"selected":""}>Acceso rápido al chat</option>
                  <option value="none" ${menuSlot==="none"?"selected":""}>Nada</option>
                </select>
              </div>
              <div class="field"><label>Video activo solo N minutos (0 = siempre)</label>
                <input name="ap_videoMins" type="number" min="0" max="60" value="${videoMins}" placeholder="0">
              </div>
              <p style="font-size:11px;opacity:.75">El carrito y el chat se renuevan: carrito con total visible y pago Yape/efectivo; chat con voz, texto y micro-videos de conversación.</p>
              ${saveBtn}
            </form>`;
          }

          if (sub === "menu") {
            /* preview inyectado abajo */
            const lm = styleExtra.labelsMenu || {};
            const ms = styleExtra.menuShow || {};
            let opOn = false, opName = "EXTRA";
            try {
              const ox = styleExtra.opcion_extra || {};
              opOn = !!(ox.activa === true || ox.activa === "true" || ox.activa === 1);
              if (ox.boton) opName = String(ox.boton);
            } catch (_) {}
            const destinations = [["perfil","Inicio"],["chat","Chat IA"],["questions","Preguntas"],["experience","Experiencia"],["info","Información"],["maps","Ubicación"],["products","Productos / servicios"],["subastas","Subastas"],["carta","Carta"],["opcion","Adicionales"],["calendario","Disponibilidad"],["valoraciones","Opiniones"],["gallery","Medios"],["services","Servicios"]];
            const row = (key, placeholder) => {
              const checked = ms[key] === false || ms[key] === "false" ? "" : "checked";
              const actions = destinations.map(([value,label]) => `<option value="${value}" ${String((styleExtra.menuActions||{})[key]||key)===value?"selected":""}>${label}</option>`).join("");
              return `<div style="display:grid;grid-template-columns:minmax(110px,1fr) minmax(140px,1fr);gap:8px;align-items:end;margin:8px 0;padding:10px;border-radius:12px;border:1px solid #ffffff18;background:#0b1220">
                <div class="field" style="margin:0"><label>Texto del menú</label><input name="lab_${key}" value="${esc(lm[key] || "")}" placeholder="${esc(placeholder)}" style="min-width:0;margin:0"></div>
                <div class="field" style="margin:0"><label>Acción al tocar</label><select name="action_${key}" style="min-width:0">${actions}</select></div>
                <label style="grid-column:1/-1;display:flex;gap:6px;align-items:center;font-weight:800;font-size:11px"><input type="checkbox" name="show_${key}" ${checked}> Mostrar en el menú</label>
              </div>`;
            };
            return `<form id="profile-save-form" class="form">${back}
              <h4>Modelo del menú</h4>
              <p style="font-size:12px;opacity:.85;margin:0 0 10px">Toca un modelo para cambiar la posición (arriba, abajo, lateral…). Luego guarda.</p>
              <input type="hidden" name="formatoId" id="formato-id-input" value="${esc(fid)}">
              <div class="format-preview-grid">${previews || "<p class='message'>No hay formatos</p>"}</div>
              <h4 style="margin:16px 0 6px">Colores y textos del menú</h4>
              <div class="card" id="preview-menu" style="margin-bottom:12px;padding:0;overflow:hidden;border:1px solid #ffffff22">
                <div data-pv-menu-bar style="display:flex;background:${esc(styleExtra.menuBg || "#06101b")}">
                  <span data-pv-menu-item style="flex:1;text-align:center;padding:12px 4px;font-size:11px;font-weight:900;color:${esc(styleExtra.menuNo || "#e2e8f0")}">Inicio</span>
                  <span data-pv-menu-item class="pv-on" style="flex:1;text-align:center;padding:12px 4px;font-size:11px;font-weight:900;color:${esc(styleExtra.menuSel || "#041018")};border-bottom:3px solid ${esc(styleExtra.menuSel || "#38bdf8")};background:#ffffff12">Productos</span>
                  <span data-pv-menu-item style="flex:1;text-align:center;padding:12px 4px;font-size:11px;font-weight:900;color:${esc(styleExtra.menuNo || "#e2e8f0")}">Chat</span>
                  <span data-pv-menu-item style="flex:1;text-align:center;padding:12px 4px;font-size:11px;font-weight:900;color:${esc(styleExtra.menuNo || "#e2e8f0")}">Más</span>
                </div>
                <p style="font-size:11px;opacity:.7;margin:8px 12px 10px">Vista previa menú horizontal</p>
              </div>
              <p style="font-size:12px;opacity:.85;margin:0 0 10px">Define el texto visible y la acción que abrirá cada pestaña. Puedes ocultar una opción con la casilla.</p>
              <p style="font-size:12px;opacity:.82">Los colores y el tamaño del menú están en <b>Colores → Menú</b>.</p>
              <h4 style="margin:16px 0 6px">Textos del menú</h4>
              <p style="font-size:11px;opacity:.8;margin:0 0 8px">Ejemplo: EXPERIENCIA → CONOCIMIENTOS</p>
              ${row("perfil", "PERFIL")}
              ${row("chat", "PREGUNTAR")}
              ${row("questions", "PREGUNTAS")}
              ${row("experience", "EXPERIENCIA")}
              ${row("info", "INFORMACIÓN")}
              ${row("maps", "UBICACIÓN")}
              ${row("products", "PRODUCTOS")}
              ${String(c.tipo_perfil || "").toUpperCase() === "NEGOCIO" ? row("subastas", "SUBASTAS") : ""}
              ${row("carta", "CARTA")}
              ${row("opcion", opName)}
              ${row("calendario", "HORARIO")}
              ${row("valoraciones", "VALORAR")}
              ${row("gallery", "VIDEOS")}
              <div class="card workspace-preview"><b>Mover menú en portada</b><input type="hidden" name="menu_pos_x" value="${esc(String(styleExtra.menu_position?.x ?? 50))}"><input type="hidden" name="menu_pos_y" value="${esc(String(styleExtra.menu_position?.y ?? 18))}"><input type="hidden" name="menu_pos_enabled" value="${styleExtra.menu_position?.enabled===true?"1":"0"}"><div data-menu-stage style="position:relative;width:min(100%,240px);height:360px;margin:10px auto;border:5px solid #334155;border-radius:28px;background:linear-gradient(#0b1220,#08111e);overflow:hidden"><div data-menu-drag style="position:absolute;left:${esc(String(styleExtra.menu_position?.x ?? 50))}%;top:${esc(String(styleExtra.menu_position?.y ?? 18))}%;transform:translate(-50%,-50%);width:82%;padding:10px 3px;border-radius:12px;background:${esc(styleExtra.menuBg || "#06101b")};color:${esc(styleExtra.menuNo || "#fff")};text-align:center;font-size:11px;font-weight:800;touch-action:none;cursor:grab;display:flex;gap:4px;flex-wrap:wrap;justify-content:center">MENÚ</div></div><small>Arrastra el menú. Se guarda su ubicación en la portada.</small></div>
              ${saveBtn}
            </form>`;
          }

          if (sub === "titulo") {
            return `<div class="form">${back}<h4>Título del perfil</h4>
              <p>El nombre y la información del encabezado se editan en la pestaña <b>Información</b>. Su tipografía, color, contorno, brillo y tamaño están en <b>Colores → Título</b>.</p>
              <button type="button" class="action" data-account-tab="info">Editar nombre e información</button>
              <button type="button" class="action" data-format-sub="colores" data-color-section="titulo">Abrir colores del título</button></div>`;
          }

          if (sub === "botones") {
            const isBiz = String(c.tipo_perfil || "").toUpperCase() === "NEGOCIO";
            const bo = styleExtra.btnOrder || {};
            const layout = bo.layout || "1g2p";
            const slots = Array.isArray(bo.slots) ? bo.slots : [];
            const primary = slots[0] || bo.primary || (isBiz ? "products" : "questions");
            const s1 = slots[1] != null ? slots[1] : (Array.isArray(bo.secondary) ? bo.secondary[0] : "none");
            const s2 = slots[2] != null ? slots[2] : (Array.isArray(bo.secondary) ? bo.secondary[1] : "none");
            const s3 = slots[3] != null ? slots[3] : (Array.isArray(bo.secondary) ? bo.secondary[2] : "none");
            const s4 = slots[4] != null ? slots[4] : "none";
            const s5 = slots[5] != null ? slots[5] : "none";
            let opOn = false, opLab = "Extra";
            try {
              const ox = styleExtra.opcion_extra || {};
              opOn = !!(ox.activa === true || ox.activa === "true" || ox.activa === 1);
              if (ox.boton) opLab = ox.boton;
            } catch (_) {}
            const lb = styleExtra.labelsBtn || {};
            const optsCore = isBiz
              ? [
                  ["products", "Ver carrito / productos"],
                  ["subastas", "Ir a subastas"],
                  ["carta", "Carta del día"],
                  ["chat", "Preguntar (IA)"],
                  ["questions", "Preguntas"],
                  ["info", "Información"],
                  ["gallery", "Videos"],
                  ["calendario", "Horario"],
                  ["valoraciones", "Valorar"],
                  ["share_carta", "Compartir carta"],
                  ["download_carta", "Bajar carta"],
                ]
              : [
                  ["questions", "Preguntas"],
                  ["chat", "Preguntar (IA)"],
                  ["experience", "Experiencia"],
                  ["info", "Información"],
                  ["gallery", "Videos"],
                  ["share_cv", "Compartir CV"],
                  ["download_cv", "Bajar CV"],
                ];
            if (opOn) optsCore.push(["opcion", opLab || "Extra"]);
            // Gráfico / opción extra ya está si opOn
            const opts = [["none", "— Ninguno —"]].concat(optsCore);
            const optHtml = (sel) => opts.map(([v,l]) => `<option value="${v}" ${String(sel)===String(v)?"selected":""}>${l}</option>`).join("");
            return `<form id="profile-save-form" class="form">${back}
              <h4>Botones de la portada</h4>
              <div class="card" id="preview-botones" style="margin-bottom:12px;padding:14px;background:#0b1220;border:1px solid #ffffff22">
                <p style="font-size:11px;opacity:.75;margin:0 0 8px">Vista previa</p>
                <button type="button" id="pv-btn-main" style="width:100%;padding:12px;border:0;border-radius:12px;font-weight:900;margin-bottom:8px;background:#38bdf8;color:#0b1220">Botón principal</button>
                <button type="button" id="pv-btn-sec" style="width:48%;padding:10px;border:0;border-radius:12px;font-weight:800;background:#334155;color:#fff">Secundario</button>
              </div>
              <p style="font-size:12px;opacity:.82">Colores, brillo y tamaño están en <b>Colores → Botones</b>.</p>
              <h4 style="margin:14px 0 6px">Distribución</h4>
              <div class="field"><label>Cómo se ven</label>
                <select name="btnLayout">
                  <option value="1g" ${layout==="1g"?"selected":""}>1 botón grande</option>
                  <option value="1g2p" ${!layout||layout==="1g2p"?"selected":""}>1 grande + 2 pequeños</option>
                  <option value="3g" ${layout==="3g"?"selected":""}>3 botones grandes (uno bajo otro)</option>
                  <option value="2g" ${layout==="2g"?"selected":""}>2 botones grandes</option>
                  <option value="1g1p" ${layout==="1g1p"?"selected":""}>1 grande + 1 pequeño</option>
                  <option value="2g2p" ${layout==="2g2p"?"selected":""}>2 grandes + 2 pequeños</option>
                </select>
              </div>
              <p style="font-size:11px;opacity:.85;margin:0 0 10px">Grande = todo el ancho · Pequeño = mitad. Incluye <b>Compartir</b> y <b>Bajar</b> CV/carta; elige <b>Ninguno</b> para ocultarlos.</p>
              <h4 style="margin:14px 0 6px">Qué hace cada botón</h4>
              <div class="grid2 btn-action-row"><div class="field"><label>Botón 1 · Texto</label><input name="blab_slot0" maxlength="40" value="${esc(lb.slot0||"")}" placeholder="Texto del botón 1"></div><div class="field"><label>Acción del botón 1</label><select name="btnSlot0">${optHtml(primary)}</select></div></div>
              <div class="grid2 btn-action-row"><div class="field"><label>Botón 2 · Texto</label><input name="blab_slot1" maxlength="40" value="${esc(lb.slot1||"")}" placeholder="Texto del botón 2"></div><div class="field"><label>Acción del botón 2</label><select name="btnSlot1">${optHtml(s1)}</select></div></div>
              <div class="grid2 btn-action-row"><div class="field"><label>Botón 3 · Texto</label><input name="blab_slot2" maxlength="40" value="${esc(lb.slot2||"")}" placeholder="Texto del botón 3"></div><div class="field"><label>Acción del botón 3</label><select name="btnSlot2">${optHtml(s2)}</select></div></div>
              <div class="grid2 btn-action-row"><div class="field"><label>Botón 4 · Texto</label><input name="blab_slot3" maxlength="40" value="${esc(lb.slot3||"")}" placeholder="Texto del botón 4"></div><div class="field"><label>Acción del botón 4</label><select name="btnSlot3">${optHtml(s3)}</select></div></div>
              <div class="grid2 btn-action-row"><div class="field"><label>Botón 5 · Texto</label><input name="blab_slot4" maxlength="40" value="${esc(lb.slot4||"")}" placeholder="Texto del botón 5"></div><div class="field"><label>Acción del botón 5</label><select name="btnSlot4">${optHtml(s4)}</select></div></div>
              <div class="grid2 btn-action-row"><div class="field"><label>Botón 6 · Texto</label><input name="blab_slot5" maxlength="40" value="${esc(lb.slot5||"")}" placeholder="Texto del botón 6"></div><div class="field"><label>Acción del botón 6</label><select name="btnSlot5">${optHtml(s5)}</select></div></div>
              ${saveBtn}
            </form>
            `;
          }

          if (sub === "info") {
            return `<form id="profile-save-form" class="form">${back}
              <h4>Información / Experiencia / Preguntas</h4>
              <p style="font-size:12px;opacity:.85">Afecta a información, experiencia (CV) y preguntas en el perfil público.</p>
              <div class="colors">
                <div class="field"><label>Color del texto</label><input name="secColor" type="color" value="${esc(styleExtra.secColor || c.color_texto || "#f8fafc")}"></div>
                <div class="field"><label>Glow del texto</label><input name="secGlow" type="color" value="${esc(styleExtra.secGlow || "#38bdf8")}"></div>
                <div class="field"><label>Fondo de la tarjeta</label><input name="secBg" type="color" value="${esc(styleExtra.secBg || "#0b1220")}"></div>
                <div class="field"><label>Borde de la tarjeta</label><input name="secBorder" type="color" value="${esc(styleExtra.secBorder || "#38bdf8")}"></div>
              </div>
              <div class="field"><label>Fuente</label><select name="secFont">
                <option value="system-ui">Sistema</option>
                <option value="Georgia, serif">Georgia</option>
                <option value="Arial, Helvetica, sans-serif">Arial</option>
                <option value="Impact, sans-serif">Impact</option>
                <option value="Garamond, serif">Garamond</option>
                <option value="Trebuchet MS, sans-serif">Trebuchet</option>
              </select></div>
              <div class="field"><label>Tamaño del texto</label>
                <select name="secSize">
                  <option value="16" ${String(styleExtra.secSize||"") === "16" ? "selected" : ""}>Normal</option>
                  <option value="18" ${!styleExtra.secSize || String(styleExtra.secSize) === "18" ? "selected" : ""}>Mediano</option>
                  <option value="20" ${String(styleExtra.secSize) === "20" ? "selected" : ""}>Grande</option>
                  <option value="24" ${String(styleExtra.secSize) === "24" ? "selected" : ""}>Muy grande</option>
                  <option value="28" ${String(styleExtra.secSize) === "28" ? "selected" : ""}>Impacto</option>
                </select>
              </div>
              <div class="field"><label>Tamaño del título de cada ítem</label>
                <select name="secTitleSize">
                  <option value="18" ${String(styleExtra.secTitleSize||"") === "18" ? "selected" : ""}>Normal</option>
                  <option value="22" ${!styleExtra.secTitleSize || String(styleExtra.secTitleSize) === "22" ? "selected" : ""}>Grande</option>
                  <option value="26" ${String(styleExtra.secTitleSize) === "26" ? "selected" : ""}>Muy grande</option>
                  <option value="30" ${String(styleExtra.secTitleSize) === "30" ? "selected" : ""}>Impacto</option>
                </select>
              </div>
              ${saveBtn}
            </form>`;
          }

          
          if (sub === "redes") {
            const r = styleExtra.redes || {};
            return `<form id="profile-save-form" class="form">${back}
              <h4>Redes sociales</h4>
              <p style="font-size:12px;opacity:.85">Solo aparecen en la carátula las cajas que rellenes (arriba a la derecha).</p>
              <div class="field"><label>Facebook</label><input name="redFacebook" value="${esc(r.facebook || "")}" placeholder="https://facebook.com/tu-pagina"></div>
              <div class="field"><label>Instagram</label><input name="redInstagram" value="${esc(r.instagram || "")}" placeholder="https://instagram.com/tu-usuario"></div>
              <div class="field"><label>TikTok</label><input name="redTiktok" value="${esc(r.tiktok || "")}" placeholder="https://tiktok.com/@tu-usuario"></div>
              <div class="field"><label>WhatsApp</label><input name="redWhatsapp" value="${esc(r.whatsapp || "")}" placeholder="999888777 o 51999888777"></div>
              <p style="font-size:11px;opacity:.75">WhatsApp: solo el número basta (ej. 999888777). Si es de Perú se antepone 51. También puedes poner el enlace wa.me completo.</p>
              ${saveBtn}
            </form>`;
          }

// home: solo secciones (modelos van dentro de Menú)
          return `<div class="form">
            <p style="font-size:13px;opacity:.9;margin:0 0 12px">Elige qué quieres personalizar:</p>
            <div class="format-home-grid">
              <button type="button" class="format-home-btn" data-format-sub="apertura">🚪 Apertura</button>
              <button type="button" class="format-home-btn" data-format-sub="menu">📋 Menú</button>
              <button type="button" class="format-home-btn" data-format-sub="botones">🔘 Botones</button>
              <button type="button" class="format-home-btn" data-format-sub="redes">📱 Redes sociales</button>
              <button type="button" class="format-home-btn" data-format-sub="colores">🎨 Colores</button>
            </div>
            <p style="font-size:11px;opacity:.7;margin-top:14px">En <b>Apertura</b> decides qué se ve al entrar. Menú, botones, título y redes conservan sus datos y destinos; <b>Colores</b> reúne su apariencia.</p>
          </div>`;
        }

        if (tab === "questions") {
          const rows = (questions.length ? questions : [{ pregunta: "", respuesta: "" }, { pregunta: "", respuesta: "" }])
            .map((q, i) => `<div class="card" data-qa-row><div class="field"><label>Pregunta ${i + 1}</label><input data-qa-pregunta value="${esc(q.pregunta || q[0] || "")}"></div><div class="field"><label>Respuesta</label><textarea data-qa-respuesta rows="2">${esc(q.respuesta || q[1] || "")}</textarea></div></div>`)
            .join("");
          const pq = styleExtra;
          return `<form id="questions-form" class="form">
            <p>Preguntas preconfiguradas (pregunta + respuesta). Puedes agregar más.</p>
            <div id="qa-list">${rows}</div>
            <button type="button" class="action" id="qa-add">+ Añadir pregunta</button>
            <h4 style="margin-top:18px">Apariencia de las preguntas</h4>
            <p style="font-size:12px;opacity:.85">Color, tamaño y glow de las preguntas y respuestas en tu WebPocket público.</p>
            <div class="colors">
              <div class="field"><label>Color de la letra</label><input name="pregColor" type="color" value="${esc(pq.pregColor || pq.secColor || c.color_texto || "#f8fafc")}"></div>
              <div class="field"><label>Color del glow</label><input name="pregGlow" type="color" value="${esc(pq.pregGlow || pq.secGlow || "#38bdf8")}"></div>
            </div>
            <label style="display:flex;gap:8px;align-items:center;font-weight:800;margin:8px 0">
              <input type="checkbox" name="pregGlowOn" ${pq.pregGlowOn !== false && pq.pregGlowOn !== "false" ? "checked" : ""}> Activar glow
            </label>
            <div class="field"><label>Tamaño de letra</label>
              <select name="pregSize">
                <option value="16" ${String(pq.pregSize||"") === "16" ? "selected" : ""}>Normal (16)</option>
                <option value="18" ${!pq.pregSize || String(pq.pregSize) === "18" ? "selected" : ""}>Mediano (18)</option>
                <option value="20" ${String(pq.pregSize) === "20" ? "selected" : ""}>Grande (20)</option>
                <option value="24" ${String(pq.pregSize) === "24" ? "selected" : ""}>Muy grande (24)</option>
                <option value="28" ${String(pq.pregSize) === "28" ? "selected" : ""}>Impacto (28)</option>
              </select>
            </div>
            <div class="field"><label>Fuente</label>
              <select name="pregFont">
                <option value="system-ui" ${!pq.pregFont || pq.pregFont === "system-ui" ? "selected" : ""}>Sistema</option>
                <option value="Georgia, serif" ${pq.pregFont === "Georgia, serif" ? "selected" : ""}>Georgia</option>
                <option value="Trebuchet MS, sans-serif" ${pq.pregFont === "Trebuchet MS, sans-serif" ? "selected" : ""}>Trebuchet</option>
                <option value="Verdana, sans-serif" ${pq.pregFont === "Verdana, sans-serif" ? "selected" : ""}>Verdana</option>
                <option value="Garamond, serif" ${pq.pregFont === "Garamond, serif" ? "selected" : ""}>Garamond</option>
                <option value="Impact, sans-serif" ${pq.pregFont === "Impact, sans-serif" ? "selected" : ""}>Impact</option>
              </select>
            </div>
            <button class="submit" style="margin-top:12px">Guardar preguntas y estilo</button>
          </form>`;
        }

        if (tab === "media") {
          // audio opcional para el perfil publico

          return `<div class="form"><p>Foto, video o CV. <b>Cada subida reemplaza</b> el anterior. Videos máximo <b>15 MB</b> (comprime si pesa más).</p>
            <form id="media-form" class="form">
              <div class="field"><label>Tipo</label><select name="kind"><option value="foto">Foto de perfil</option><option value="video">Video de perfil</option>${!isBusiness ? '<option value="cv">Curriculum (PDF/DOC)</option>' : '<option value="carta">Carta / menú (PDF, JPG, PNG)</option>'}</select></div>
              <div class="field"><label>Archivo</label><input name="file" type="file" accept="image/*,video/*,.mp4,.webm,.mov,.m4v,.avi,.mkv,.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"></div>
              <button class="submit">Subir y reemplazar</button>
            </form>
            <p class="message" style="margin-top:10px">Actual: foto ${c.urlfoto ? "✓" : "—"} · video ${c.urlvideo ? "✓" : "—"} · ${isBusiness ? ("Carta " + (c.url_carta ? "✓" : "—")) : ("CV " + (c.urlcv || c.url_cv ? "✓" : "—"))}</p>
            <form id="youtube-form" class="form card"><h4>Enlaces de video</h4><p>Agrega videos de YouTube o Vimeo que aparecerán en la sección Medios.</p><div id="video-list">${String(links||"").split(/\n/).map((u,i)=>u.trim()? `<div class="field" data-video-row><label>Video ${i+1}</label><div class="grid2"><input data-video-url type="url" value="${esc(u.trim())}" placeholder="https://youtube.com/..."><button type="button" class="action" data-remove-video>Quitar</button></div></div>`:"").join("") || '<div class="field" data-video-row><label>Video 1</label><div class="grid2"><input data-video-url type="url" placeholder="https://youtube.com/..."><button type="button" class="action" data-remove-video>Quitar</button></div></div>'}</div><button type="button" class="action" id="video-add">+ Añadir video</button><button class="submit">Guardar enlaces</button></form>
          </div>`;
        }

        if (tab === "videos") {
          const urls = String(links || "").split(/\n/).map((x) => x.trim()).filter(Boolean);
          const boxes = (urls.length ? urls : [""]).map((u, i) => `<div class="field" data-video-row><label>Video ${i + 1}</label><div class="grid2"><input data-video-url type="url" placeholder="youtube.com/..." value="${esc(u)}"><button type="button" class="action" data-remove-video>Quitar</button></div></div>`).join("");
          return `<form id="youtube-form" class="form"><p>Enlaces de video (se autocompleta https:// si falta).</p><div id="video-list">${boxes}</div><button type="button" class="action" id="video-add">+ Añadir más video</button><button class="submit" style="margin-top:12px">Guardar videos</button></form>`;
        }

        if (tab === "extras") {
          const pays = a.payments || [];
          const statusOf = (tipo) => {
            const rows = pays.filter((p) => String(p.estado_pago || "").toUpperCase().includes(tipo));
            const last = rows[rows.length - 1];
            if (!last) return { st: "NONE", row: null };
            const st = String(last.estado_pago || "").toUpperCase();
            if (st.includes("APROBADO") || st.includes("ACTIVO")) return { st: "APROBADO", row: last };
            if (st.includes("RECHAZ")) return { st: "RECHAZADO", row: last };
            if (st.includes("PENDIENTE")) return { st: "PENDIENTE", row: last };
            return { st: "NONE", row: last };
          };
          const hasIA = String(c.modalidad || "").toUpperCase() === "IA" || c.ia_activa;
          const services = [
            { id: "IA", title: "Chat IA", desc: "Asistente con prompt y conocimiento propio. Responde según lo que configures en la pestaña IA.", owned: hasIA },
            { id: "PRODUCTOS_EXTRA", title: "Productos adicionales", desc: "Amplía el límite de productos del carrito cuando necesites más de 10.", owned: false, biz: true },
            { id: "OPCION_EXTRA", title: "Añadir opción", desc: "Añade un botón extra: texto, imagen, giras, estadísticas, gráficos o carta del día. Gratis.", owned: !!(() => { try { const j = JSON.parse(c.estilo_marco||"{}"); return j.opcion_extra && j.opcion_extra.activa; } catch { return false; } })() || !!(c.carta_diaria_activa), biz: false, free: true },
            { id: "FORMULARIO", title: "Formulario de contacto", desc: "Crea un formulario para guardar datos directamente en tu base de contactos.", owned: true, free: true },
            { id: "CALENDARIO", title: "Calendario de disponibilidad", desc: "Muestra qué días y horarios está disponible tu negocio. Activación gratis.", owned: !!(c.calendario_activo || (() => { try { return JSON.parse(c.estilo_marco||"{}").calendario_activo; } catch { return false; } })()), biz: true, free: true },
            { id: "VALORACIONES", title: "Puntos y opiniones", desc: "Los clientes ponen su nombre y un puntaje (1-5) a tu negocio. Activación gratis.", owned: !!(c.valoraciones_activo || (() => { try { return JSON.parse(c.estilo_marco||"{}").valoraciones_activo; } catch { return false; } })()), biz: true, free: true },
            { id: "VIDEO_CREATIVO", title: "Videos creativos", desc: "Pago único. Créditos para animar una foto o texto; el admin sube el video a tu perfil.", owned: Number(c.video_creativo_creditos||0) > 0, free: false },
          ].filter((s) => !s.biz || isBusiness);

          const sub = state.extrasSub || "home";
          const back = `<button type="button" class="action" data-extras-sub="home" style="width:100%;margin-bottom:12px">← Volver a Adicionales</button>`;

          if (sub === "home") {
            const cards = services.map((s) => {
              const info = statusOf(s.id);
              let badge = "Disponible";
              let badgeCls = "";
              if (s.owned || info.st === "APROBADO") { badge = "Activo"; badgeCls = "ok"; }
              else if (info.st === "PENDIENTE") { badge = "En revisión"; }
              else if (info.st === "RECHAZADO") { badge = "Rechazado"; }
              else if (s.free) { badge = "Gratis"; badgeCls = "ok"; }
              return `<button type="button" class="format-home-btn" data-extras-sub="${s.id}" style="text-align:left;display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-height:88px">
                <span style="font-size:15px;font-weight:900">${esc(s.title)}</span>
                <span style="font-size:11px;opacity:.8;font-weight:600">${esc(s.desc.slice(0, 70))}${s.desc.length>70?"…":""}</span>
                <span class="message ${badgeCls}" style="margin:4px 0 0;padding:4px 8px;font-size:11px">${badge}</span>
              </button>`;
            }).join("");
            return `<div class="form">
              <p style="font-size:13px;opacity:.9;margin:0 0 12px">Elige un servicio adicional:</p>
              <div class="format-home-grid">${cards}</div>
            </div>`;
          }

          const s = services.find((x) => x.id === sub) || services[0];
          if (!s) {
            state.extrasSub = "home";
            return `<div class="form"><p>Servicio no disponible.</p>${back}</div>`;
          }
          const info = statusOf(s.id);
          let body = "";
          if (s.id === "FORMULARIO") {
            const cfg = styleExtra.formulario_publico || {};
            const fields = Array.isArray(cfg.campos) && cfg.campos.length ? cfg.campos : [{ key: "nombre", label: "Nombre", tipo: "text", obligatorio: true }, { key: "telefono", label: "Teléfono", tipo: "tel", obligatorio: true }];
            const rows = fields.map((f, i) => `<div class="card" data-form-field style="display:grid;grid-template-columns:1fr 110px auto;gap:8px;align-items:center"><input name="field_label_${i}" value="${esc(f.label || "Campo")}" placeholder="Etiqueta"><select name="field_type_${i}"><option value="text" ${f.tipo==="text"?"selected":""}>Texto</option><option value="tel" ${f.tipo==="tel"?"selected":""}>Teléfono</option><option value="email" ${f.tipo==="email"?"selected":""}>Correo</option><option value="textarea" ${f.tipo==="textarea"?"selected":""}>Texto largo</option></select><button type="button" class="action danger" data-form-field-remove>×</button></div>`).join("");
            return `<div class="form">${back}<h4>Formulario de contacto</h4><form id="client-form-builder" class="card form"><label class="checkline"><input name="activo" type="checkbox" ${cfg.activo===false?"":"checked"}> Mostrar formulario en el perfil</label><div class="field"><label>Título</label><input name="titulo" value="${esc(cfg.titulo||"Déjanos tus datos")}"></div><div class="field"><label>Texto del botón</label><input name="boton" value="${esc(cfg.boton||"Enviar")}"></div><h4>Campos</h4><div id="custom-form-fields">${rows}</div><button type="button" class="action" data-form-field-add>Añadir campo</button><div class="field"><label>Imagen de fondo</label><input type="file" accept="image/png,image/jpeg,image/webp" data-form-background><input type="hidden" name="fondo_url" value="${esc(cfg.fondo_url||"")}"><small data-form-background-status>${cfg.fondo_url?"Imagen cargada":""}</small></div><div class="card"><b>Ubicación del botón en el celular</b><div data-form-phone-stage style="position:relative;margin:12px auto;width:210px;height:360px;border:5px solid #334155;border-radius:28px;background:${cfg.fondo_url?`linear-gradient(#0005,#0005),url('${esc(cfg.fondo_url)}') center/cover`:`linear-gradient(#0b1220,#08111e)`};"><button type="button" data-form-button-drag style="position:absolute;left:${Number(cfg.pos_x||50)}%;top:${Number(cfg.pos_y||82)}%;transform:translate(-50%,-50%);padding:10px 14px;border-radius:12px;background:#22c55e;color:white;font-weight:800;touch-action:none">${esc(cfg.boton||"Enviar")}</button></div><small>Arrastra el botón para elegir su ubicación.</small><input type="hidden" name="pos_x" value="${Number(cfg.pos_x||50)}"><input type="hidden" name="pos_y" value="${Number(cfg.pos_y||82)}"></div><button class="submit">Guardar formulario</button></form></div>`;
          }
          if (s.id === "CARTA_DIARIA" && s.owned) {
            body = `<p class="message ok">Ya tienes Carta diaria activa.</p>
              <button type="button" class="action" data-deactivate-carta>Desactivar gratis</button>`;
          } else if (s.owned || info.st === "APROBADO") {
            body = `<p class="message ok">Ya tienes este servicio activo en tu cuenta.</p>`;
            if (s.id === "CARTA_DIARIA")
              body += `<button type="button" class="action" data-deactivate-carta style="margin-top:8px">Desactivar del menú</button>`;
            if (s.id === "CALENDARIO")
              body += `<button type="button" class="action" data-deactivate-free="CALENDARIO" style="margin-top:8px">Desactivar del menú</button>
                <p style="font-size:12px;opacity:.85;margin-top:10px">Configura horarios en la pestaña Calendario.</p>`;
            if (s.id === "VALORACIONES")
              body += `<button type="button" class="action" data-deactivate-free="VALORACIONES" style="margin-top:8px">Desactivar del menú</button>`;
            if (s.id === "OPCION_EXTRA")
              body += `<button type="button" class="action" data-account-tab="opcion" style="margin-top:8px;width:100%">Configurar opción</button>
                <button type="button" class="action" data-deactivate-free="OPCION_EXTRA" style="margin-top:8px">Desactivar del menú</button>`;
          } else if (info.st === "PENDIENTE") {
            body = `<p class="message">Solicitud en revisión. El administrador validará tu voucher.</p>`;
          } else if (info.st === "RECHAZADO") {
            body = `<p class="message">Pago rechazado. Puedes volver a intentar con otro voucher.</p>`;
          }

          if (!body || info.st === "RECHAZADO" || info.st === "NONE") {
            if (s.free && !s.owned) {
              body = `<p style="font-size:13px;line-height:1.45;opacity:.9">${esc(s.desc)}</p>
                <button type="button" class="submit" data-activate-free="${s.id}">Activar gratis</button>`;
            } else if (!s.owned && info.st !== "PENDIENTE" && info.st !== "APROBADO") {
              const plans = a.plans || state.account?.plans || [];
              const tipo = c.tipo_perfil || "CV";
              let base3 = 10, base6 = 20, base12 = 30;
              if (s.id === "IA") {
                base3 = 30;
                base6 = 60;
                base12 = 120;
              } else if (s.id === "CARRITO") {
                base3 = planPrice(plans, tipo, "precio_carrito") || 10;
                base6 = planPrice(plans, tipo, "precio_carrito_6") || base3 * 2;
                base12 = base3 * 3;
              } else if (s.id === "PRODUCTOS_EXTRA") {
                base3 = planPrice(plans, tipo, "precio_producto_adicional") || 5;
                base6 = planPrice(plans, tipo, "precio_producto_adicional_6") || 8;
                base12 = planPrice(plans, tipo, "precio_producto_adicional_12") || 12;
              } else if (s.id === "VIDEO_CREATIVO") {
                base3 = planPrice(plans, tipo, "precio_video_creativo") || 20;
              }
              const p3 = typeof proratePrice === "function" ? proratePrice(base3, c) : base3;
              const p6 = Math.min(base6, Math.round(p3 * 2 * 100) / 100);
              const p12 = Math.min(base12, Math.round(p3 * 3 * 100) / 100);
              const d = typeof daysLeft === "function" ? daysLeft(c) : null;
              if (s.id === "VIDEO_CREATIVO") {
                body = `<p style="font-size:13px;line-height:1.45;opacity:.9;margin-bottom:10px">${esc(s.desc)}</p>
                  <p class="message">Pago único · S/. ${base3} · 5 intentos</p>
                  <div class="field"><label>Foto 1 (principal) *</label>
                    <input type="file" accept="image/*" data-svc-foto1="${s.id}">
                  </div>
                  <div class="field"><label>Foto 2 (opcional)</label>
                    <input type="file" accept="image/*" data-svc-foto2="${s.id}">
                  </div>
                  <div class="field"><label>Mensaje / qué deseas (opcional)</label>
                    <textarea data-svc-msg="${s.id}" rows="3" maxlength="800" placeholder="Ej. Animar la foto con texto ‘Feliz cumpleaños María’, estilo alegre…"></textarea>
                  </div>
                  <div class="field"><label>Voucher / comprobante *</label>
                    <input type="file" accept="image/*,.pdf" data-svc-file="${s.id}">
                  </div>
                  <button type="button" class="submit" data-request-service="${s.id}">Solicitar video creativo</button>`;
              } else {
                body = `<p style="font-size:13px;line-height:1.45;opacity:.9;margin-bottom:10px">${esc(s.desc)}</p>
                  <div class="field"><label>Duración del servicio</label>
                    <select data-svc-meses="${s.id}">
                      <option value="3" data-monto="${p3}">3 meses · S/. ${p3}${d!=null?" (prorrateo "+d+" días)":""}</option>
                      <option value="6" data-monto="${p6}">6 meses · S/. ${p6}</option>
                      <option value="12" data-monto="${p12}">12 meses · S/. ${p12}</option>
                    </select>
                  </div>
                  <p style="font-size:11px;opacity:.8">El monto se ajusta a los días restantes de tu cuenta.</p>
                  <div class="field"><label>Voucher / comprobante</label><input type="file" accept="image/*,.pdf" data-svc-file="${s.id}"></div>
                  <button type="button" class="submit" data-request-service="${s.id}">Solicitar · subir voucher</button>`;
              }
            }
          }

          return `<div class="form">${back}
            <h4 style="margin:0 0 8px">${esc(s.title)}</h4>
            ${body}
          </div>`;
        }


            
        if (tab === "config") {
          const d = daysLeft(c);
          let forcePortrait = false; try { const raw=String(c.estilo_marco||""); if(raw.startsWith("{")) forcePortrait=JSON.parse(raw).force_portrait===true; } catch (_) {}
          let sinTitulo = false;
          try {
            if (String(c.estilo_marco || "").startsWith("{"))
              sinTitulo = JSON.parse(c.estilo_marco).sin_titulo === true;
          } catch (_) {}
          sinTitulo = sinTitulo || c.ocultar_datos === true || c.sin_titulo === true;
          return `<div class="form">
            <p class="message" style="background:#422006;border-color:#fbbf24;color:#fef3c7">⏱ Días restantes: <b>${d == null ? "—" : d}</b>${c.fecha_fin ? " (hasta " + new Date(c.fecha_fin).toLocaleDateString() + ")" : ""}</p>



            <form id="portrait-setting-form" class="card form">
              <h4>Orientación de pantalla</h4>
              <label style="display:flex;gap:10px;align-items:center;font-weight:800"><input type="checkbox" name="force_portrait" ${forcePortrait?"checked":""}> Mantener la pantalla en vertical</label>
              <small>El navegador puede limitar el bloqueo de orientación. Se aplicará cuando el dispositivo lo permita.</small>
              <button type="submit" class="action" style="width:100%;margin-top:10px">Guardar orientación</button>
            </form>

            <hr style="border-color:#fff2;margin:18px 0">
            <form id="credentials-form" class="form">
              <h4>Cambiar usuario y contraseña</h4>
              <div class="field"><label>Usuario</label>
                <input name="newUser" type="text" value="${esc(c.usuario || "")}" placeholder="Tu usuario" autocomplete="off" required>
              </div>
              <div class="field"><label>Contraseña</label>
                <input name="newPassword" type="text" placeholder="Déjala vacía si no quieres cambiarla" autocomplete="off">
              </div>
              <div class="field"><label>Confirmar contraseña</label>
                <input name="confirmPassword" type="text" placeholder="Repite la nueva contraseña" autocomplete="off">
              </div>
              <button type="submit" class="action" style="width:100%;background:#2563eb;color:#fff">Guardar cambios</button>
            </form>



            
            <hr style="border-color:#fff2;margin:18px 0">
            <form id="tipo-form" class="form">
              <h4>Cambiar CV ↔ Negocio</h4>
              <p class="message">⚠️ Se borrarán nombre, perfil, experiencia, productos, preguntas, etc. Es irreversible.</p>
              <div class="field"><label>Nuevo tipo</label>
                <select name="tipo_perfil">
                  <option value="CV" ${String(c.tipo_perfil||"").toUpperCase()!=="NEGOCIO"?"selected":""}>CV</option>
                  <option value="NEGOCIO" ${String(c.tipo_perfil||"").toUpperCase()==="NEGOCIO"?"selected":""}>Negocio</option>
                </select>
              </div>
              <button type="submit" class="action" style="width:100%">Cambiar tipo de perfil</button>
            </form>



</form>

           


            
            <hr style="border-color:#fff2;margin:18px 0">
            <form id="delete-self-form" class="form">
              <h4>Borrar mi cuenta</h4>
              <p class="message">⚠️ Irreversible. Escribe <b>BORRAR</b> para confirmar.</p>
              <div class="field"><label>Confirmación</label><input name="confirm" placeholder="BORRAR" autocomplete="off"></div>
              <button type="submit" class="action" style="width:100%;border-color:#f87171;color:#fecaca">Eliminar cuenta</button>
            </form>
          </div>`;
        }


        if (tab === "servicios") {
          if (isBusiness)
            return `<p class="message">Los servicios de perfil CV están en carrito como tipo Servicio. Este panel es para CV personal.</p>`;
          const products = (a.products || []).filter(
            (x) => String(x.tipo || x.modo || "").toLowerCase() === "servicio",
          );
          const edit = state.productEdit || null;
          if (edit) {
            const pr = edit.id ? edit : {};
            const foto = pr.foto || pr.url_foto || "";
            let productMeta = {};
            try { const d=String(pr.descripcion||""); const ix=d.indexOf("@@MOCKUP@@"); if(ix>=0) productMeta=JSON.parse(d.slice(ix+10).trim()); } catch(_) {}
            const opcionesText = Array.isArray(productMeta.opciones) ? productMeta.opciones.join("\n") : "";
            return `<div class="form">
              <h4 style="margin:0 0 8px">${pr.id ? "Editar servicio" : "Añadir servicio"}</h4>
              <p class="message" style="margin:0 0 12px">Solo informativo en tu CV (sin carrito ni venta).</p>
              <form id="product-one-form" class="form" data-cv-servicio="1">
                <input type="hidden" name="id" value="${esc(pr.id || "")}">
                <input type="hidden" name="tipo" value="servicio">
                <div class="field"><label>Nombre del servicio</label>
                  <input name="descripcion" required value="${esc(String(pr.descripcion || pr.nombre || "").split("@@MOCKUP@@")[0].trim())}" placeholder="Ej. Asesoría legal, Diseño web…">
                </div>
                <div class="field"><label>Descripción / detalle</label>
                  <textarea name="notas" rows="3" placeholder="Qué incluye, para quién es, cómo trabajas…">${esc(pr.notas || pr.detalle || pr.descripcion_larga || "")}</textarea>
                </div>
                <div class="field"><label>Precio referencial (opcional)</label>
                  <input name="precio" type="number" step="0.01" min="0" value="${esc(pr.precio != null ? pr.precio : "")}" placeholder="0.00">
                </div>
                <div class="field"><label>Moneda</label>
                  <select name="moneda">
                    <option value="PEN" ${String(pr.moneda||"PEN")==="PEN"?"selected":""}>Soles (S/.)</option>
                    <option value="USD" ${String(pr.moneda||"")==="USD"?"selected":""}>Dólares ($)</option>
                  </select>
                </div>
                <div class="field"><label>Foto (subir)</label>
                  <input type="file" accept="image/*" name="fotoFile">
                  <input type="hidden" name="foto" value="${esc(foto)}">
                  ${foto ? `<img src="${esc(foto)}" alt="" style="max-width:100%;max-height:120px;border-radius:12px;margin-top:8px">` : ""}
                </div>
                <div class="field"><label>O foto por enlace</label>
                  <input name="foto_url" value="" placeholder="https://…">
                </div>
                <div class="field"><label>Opciones para elegir (máximo 10, una por línea)</label><textarea name="opciones_producto" rows="5" maxlength="500" placeholder="Ej. Lavado en seco&#10;Lavado al agua">${esc(opcionesText)}</textarea><small>El cliente escogerá una opción antes de pedir.</small></div>
                <button type="submit" class="submit">Guardar servicio</button>
                <button type="button" class="ghost" id="btn-cancel-servicio" style="margin-top:8px;width:100%">Cancelar</button>
              </form>
            </div>`;
          }
          const list = products
            .map((x) => {
              const name = String(x.descripcion || x.nombre || "Servicio").split("@@MOCKUP@@")[0].trim();
              const foto = x.foto || x.url_foto || "";
              return `<div class="card" style="display:flex;gap:12px;align-items:center;margin:0 0 10px">
                ${foto ? `<img src="${esc(foto)}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:12px">` : `<div style="width:64px;height:64px;border-radius:12px;background:#1e293b;display:grid;place-items:center;font-size:11px;opacity:.6">Sin foto</div>`}
                <div style="flex:1;min-width:0">
                  <b style="display:block">${esc(name)}</b>
                  <span style="font-size:12px;opacity:.8">${x.precio != null && x.precio !== "" ? "S/. " + Number(x.precio).toFixed(2) : "Sin precio"}</span>
                </div>
                <button type="button" class="ghost" data-edit-servicio="${esc(x.id)}" style="padding:8px 10px">Editar</button>
                <button type="button" class="ghost" data-del-servicio="${esc(x.id)}" style="padding:8px 10px;color:#fca5a5">Borrar</button>
              </div>`;
            })
            .join("");
          return `<div class="form">
            <h4 style="margin:0 0 8px">Servicios de tu CV</h4>
            <p class="message" style="margin:0 0 12px">Se guardan en la tabla productos (tipo servicio). En tu web se muestran sin carrito, solo a modo explicativo y en el chat.</p>
            <button type="button" class="submit" id="btn-add-servicio" style="margin-bottom:14px">+ Añadir servicio</button>
            ${list || '<p class="message">Aún no tienes servicios. Añade el primero.</p>'}
          </div>`;
        }

        if (tab === "carrito") {
          if (!isBusiness) return `<p class="message">El carrito solo está disponible para perfiles NEGOCIO. En CV usa la pestaña <b>Servicios</b>.</p>`;
          if (!isBusiness && !c.carrito_activo && c.carrito_menu !== true)
            return `<p class="message">Carrito no activo. Pide al administrador que lo habilite.</p>`;
          const products = a.products || [];
          const maxP = 10 + Number(c.productos_extra_limite || 0);
          let styleExtra = {};
          try {
            if (String(c.estilo_marco || "").startsWith("{")) styleExtra = JSON.parse(c.estilo_marco);
          } catch (_) {}
          const cartFmt = styleExtra.cart_formato || c.estilo_tarjetas || "carrito_grilla";
          const cartBg = styleExtra.cart_fondo || "";
          const formats = [
            ["carrito_swipe", "Swipe · foto a pantalla"],
            ["carrito_hero", "Hero · foto grande"],
            ["carrito_lista", "Lista Pro"],
            ["carrito_grilla", "Grilla 2 columnas"],
            ["carrito_vitrina", "Vitrina horizontal"],
            ["carrito_market", "Market"],
          ];
          const showStock = styleExtra.mostrar_stock === true || styleExtra.mostrar_stock === "true" || styleExtra.mostrar_stock === 1 || styleExtra.mostrar_stock === "1";
          const parseMock = (pr) => {
            try {
              const d = String(pr.descripcion || "");
              const ix = d.indexOf("@@MOCKUP@@");
              if (ix >= 0) return JSON.parse(d.slice(ix + 10));
            } catch (_) {}
            return null;
          };
          const rows = (products.length ? products : [{}]).map((pr, i) => {
            const foto = pr.foto || pr.url_foto || "";
            const mock = parseMock(pr);
            const nameOnly = (() => {
              const d = String(pr.descripcion || pr.nombre || "");
              const ix = d.indexOf("@@MOCKUP@@");
              return (ix >= 0 ? d.slice(0, ix) : d).trim();
            })();
            const bases = (mock && mock.bases) || [{ color: "Negro", foto: "" }, { color: "Blanco", foto: "" }, { color: "Amarillo", foto: "" }];
            while (bases.length < 3) bases.push({ color: "", foto: "" });
            return `<article class="card" data-product-row>
              <div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:10px">
                <div style="width:72px;height:72px;border-radius:12px;overflow:hidden;background:#0b1220;border:1px solid #fff2;flex-shrink:0">
                  <img data-prod-preview src="${esc(foto || "")}" alt="" style="width:100%;height:100%;object-fit:cover;${foto ? "" : "display:none"}">
                  <div data-prod-placeholder style="width:100%;height:100%;display:${foto ? "none" : "flex"};align-items:center;justify-content:center;font-size:11px;opacity:.5">Sin foto</div>
                </div>
                <div style="flex:1">
                  <div class="field" style="margin:0"><label>Foto del producto</label>
                    <input data-prod-foto type="file" accept="image/*">
                    <input type="hidden" data-prod-foto-url value="${esc(foto)}">
                  </div>
                </div>
              </div>
              <div class="field"><label>Nombre / descripción</label><input data-prod-name value="${esc(nameOnly)}" placeholder="Ej. Polo personalizable"></div>
              <div class="field"><label>Opciones para elegir (máximo 10, una por línea)</label><textarea data-prod-options rows="4" maxlength="500" placeholder="Ej. Sabor vainilla&#10;Sabor chocolate">${esc(Array.isArray(mock?.opciones)?mock.opciones.join("\n"):"")}</textarea></div>
              <div class="grid2">
                <div class="field"><label>Precio a la venta</label><input data-prod-price type="number" step="0.01" min="0" value="${esc(String(pr.precio ?? ""))}" placeholder="0.00"></div>
                <div class="field"><label>Gasto operativo / precio compra (S/.)</label><input data-prod-cost type="number" step="0.01" min="0" value="${esc(String(pr.precio_compra ?? pr.costo ?? ""))}" placeholder="Costo"></div>
              </div>
              <div class="grid2">
                <div class="field"><label>Moneda</label>
                  <select data-prod-moneda>
                    <option value="PEN" ${(pr.moneda || "PEN") === "PEN" ? "selected" : ""}>Soles (S/.)</option>
                    <option value="USD" ${pr.moneda === "USD" ? "selected" : ""}>Dólares ($)</option>
                    <option value="EUR" ${pr.moneda === "EUR" ? "selected" : ""}>Euros (€)</option>
                  </select>
                </div>
                <div class="field"><label>Stock</label><input data-prod-stock type="number" min="0" value="${esc(String(pr.stock ?? ""))}" placeholder="Cantidad disponible"></div>
              </div>
              <label style="display:flex;gap:8px;align-items:center;margin:8px 0;font-size:13px;font-weight:700">
                <input type="checkbox" data-prod-mockup ${mock ? "checked" : ""}> Producto mockup (Canvas + plantillas)
              </label>
              <div data-mockup-box class="${mock ? "" : "hidden"}" style="border:1px dashed #ffffff33;border-radius:12px;padding:10px;margin-bottom:8px">
                <p style="font-size:11px;opacity:.85;margin:0 0 8px">Sube 1–3 plantillas de polo (ej. negro, blanco, amarillo). El cliente estampa su diseño encima.</p>
                ${[0,1,2].map((bi) => {
                  const b = bases[bi] || { color: "", foto: "" };
                  return `<div class="grid2" style="margin-bottom:8px;align-items:end">
                    <div class="field" style="margin:0"><label>Color ${bi+1}</label><input data-mock-color value="${esc(b.color || "")}" placeholder="${["Negro","Blanco","Amarillo"][bi]}"></div>
                    <div class="field" style="margin:0"><label>Plantilla</label>
                      <input data-mock-file type="file" accept="image/*">
                      <input type="hidden" data-mock-foto-url value="${esc(b.foto || "")}">
                      ${b.foto ? `<img src="${esc(b.foto)}" style="margin-top:4px;height:40px;border-radius:6px">` : ""}
                    </div>
                  </div>`;
                }).join("")}
              </div>
              <button type="button" class="action" data-remove-product style="width:100%;margin-top:6px">Quitar producto</button>
            </article>`;
          }).join("");
          const subCart = state.cartSub || "productos";
          const tabBtn = (id, label, active) =>
            `<button type="button" class="action" data-cart-sub="${id}" style="${
              active
                ? "background:linear-gradient(135deg,#f59e0b,#f97316);color:#111;font-weight:900"
                : id === "productos" && active
                  ? "background:linear-gradient(135deg,#38bdf8,#6366f1);font-weight:900"
                  : ""
            }">${label}</button>`;
          const tabCls = (id) => {
            const on =
              subCart === id ||
              (id === "pedidos" && (subCart === "ventas" || subCart === "pedidos"));
            return on ? "active" : "";
          };
          const tabsRow = `<div class="account-tabs-wrap cart-tabs-wrap">
              <button type="button" class="tabs-nav" data-cart-tabs-dir="-1" aria-label="Anterior">‹</button>
              <div class="account-tabs cart-subtabs" id="cart-subtabs">
                <button type="button" class="${tabCls("productos")}" data-cart-sub="productos">Productos</button>
                <button type="button" class="${tabCls("venta")}" data-cart-sub="venta">Venta directa</button>
                <button type="button" class="${tabCls("pedidos")}" data-cart-sub="pedidos">Pedidos</button>
                <button type="button" class="${tabCls("finanzas")}" data-cart-sub="finanzas">Finanzas</button>
                <button type="button" class="${tabCls("historial")}" data-cart-sub="historial">Historial</button>
                <button type="button" class="${tabCls("config")}" data-cart-sub="config">Configuración</button>
              </div>
              <button type="button" class="tabs-nav" data-cart-tabs-dir="1" aria-label="Siguiente">›</button>
            </div>`;
          const permitirTomar = styleExtra.permitir_tomar === true || styleExtra.permitir_tomar === "true";
          const avisarPedidos =
            styleExtra.avisar_pedidos === true ||
            styleExtra.avisar_pedidos === "true" ||
            styleExtra.avisar_pedidos === 1;
          
          // --- Lista de productos (desde BD) ---
          if (subCart === "productos" || !subCart) {
            const edit = state.productEdit || null; // null = lista, {} = nuevo, {id...} = editar
            if (edit) {
              const pr = edit.id ? edit : {};
              const foto = pr.foto || pr.url_foto || "";
              let productMeta = {};
              try { const d=String(pr.descripcion||""); const ix=d.indexOf("@@MOCKUP@@"); if(ix>=0) productMeta=JSON.parse(d.slice(ix+10).trim()); } catch(_) {}
              const opcionesText = Array.isArray(productMeta.opciones) ? productMeta.opciones.join("\n") : "";
              return `<div class="form">
                ${tabsRow}
                <h4 style="margin:0 0 8px">${pr.id ? "Editar producto / servicio" : "Añadir producto / servicio"}</h4>
                <form id="product-one-form" class="form">
                  <input type="hidden" name="id" value="${esc(pr.id || "")}">
                  <div class="field"><label>Tipo</label>
                    <select name="tipo" id="prod-tipo-select">
                      <option value="producto" ${String(pr.tipo||"producto")!=="servicio"?"selected":""}>Producto</option>
                      <option value="servicio" ${String(pr.tipo)==="servicio"?"selected":""}>Servicio</option>
                    </select>
                  </div>
                  <div class="field"><label>Foto (subir)</label>
                    <input type="file" accept="image/*" name="fotoFile">
                    <input type="hidden" name="foto" value="${esc(foto)}">
                    ${foto ? `<img src="${esc(foto)}" style="margin-top:8px;height:72px;border-radius:10px;object-fit:cover">` : ""}
                  </div>
                  <div class="field"><label>O foto por enlace (URL)</label>
                    <input name="foto_url" type="url" value="${esc(pr.foto_url || (String(foto||"").startsWith("http") && !String(foto||"").includes("supabase") ? foto : "") || "")}" placeholder="https://…">
                  </div>
                  <div class="field"><label>Nombre</label>
                    <input name="descripcion" required value="${esc(String(pr.descripcion || pr.nombre || "").split("@@MOCKUP@@")[0])}" placeholder="Ej. Pizza Regular / Consulta">
                  </div>
                  <div class="field"><label>Opciones para elegir (máximo 10, una por línea)</label><textarea name="opciones_producto" rows="5" maxlength="500" placeholder="Ej. Lavado en seco&#10;Lavado al agua">${esc(opcionesText)}</textarea><small>El cliente escogerá una opción antes de pedir.</small></div>
                  <div class="grid2">
                    <div class="field"><label>Precio venta</label>
                      <input name="precio" type="number" step="0.01" min="0" value="${esc(String(pr.precio ?? ""))}" required>
                    </div>
                    <div class="field"><label>Gasto operativo</label>
                      <input name="precio_compra" type="number" step="0.01" min="0" value="${esc(String(pr.precio_compra ?? pr.costo ?? ""))}">
                    </div>
                  </div>
                  <div class="grid2">
                    <div class="field"><label id="label-stock">${String(pr.tipo)==="servicio"?"Cupos / disponibilidad":"Stock"}</label>
                      <input name="stock" type="number" step="1" min="0" value="${esc(String(pr.stock ?? 0))}">
                    </div>
                    <div class="field"><label>Moneda</label>
                      <select name="moneda">
                        <option value="PEN" ${String(pr.moneda||"PEN")==="PEN"?"selected":""}>Soles (S/.)</option>
                        <option value="USD" ${String(pr.moneda)==="USD"?"selected":""}>Dólares ($)</option>
                        <option value="EUR" ${String(pr.moneda)==="EUR"?"selected":""}>Euros (€)</option>
                      </select>
                    </div>
                  </div>
                  <div id="servicio-fields" style="${String(pr.tipo)==="servicio"?"":"display:none"}">
                    <div class="field"><label>Fecha del servicio</label>
                      <input name="fecha_servicio" type="date" value="${esc(pr.fecha_servicio || "")}">
                    </div>
                    <div class="grid2">
                      <div class="field"><label>Duración (min)</label>
                        <input name="duracion_min" type="number" min="0" value="${esc(String(pr.duracion_min ?? ""))}" placeholder="60">
                      </div>
                      <div class="field"><label>Modalidad</label>
                        <select name="modalidad">
                          <option value="" ${!pr.modalidad?"selected":""}>—</option>
                          <option value="presencial" ${pr.modalidad==="presencial"?"selected":""}>Presencial</option>
                          <option value="virtual" ${pr.modalidad==="virtual"?"selected":""}>Virtual</option>
                          <option value="domicilio" ${pr.modalidad==="domicilio"?"selected":""}>A domicilio</option>
                        </select>
                      </div>
                    </div>
                    <div class="field"><label>Lugar / enlace</label>
                      <input name="lugar" value="${esc(pr.lugar || "")}" placeholder="Dirección o link Meet/Zoom">
                    </div>
                    <div class="field"><label>Notas del servicio</label>
                      <textarea name="notas_servicio" rows="2" placeholder="Qué incluye, requisitos…">${esc(pr.notas_servicio || "")}</textarea>
                    </div>
                  </div>
                  <button type="submit" class="submit" style="width:100%;margin-top:8px">Guardar</button>
                  <button type="button" class="action" id="btn-cancel-product" style="width:100%;margin-top:8px">Volver a la lista</button>
                </form>
              </div>`;
            }
            // LISTA
            const list = (a.products || []).slice().sort((x, y) => Number(x.orden||0) - Number(y.orden||0));
            const low = list.filter((p) => {
              const s = p.stock != null && p.stock !== "" ? Number(p.stock) : null;
              return s != null && s <= 3;
            });
            const alerts = low.length
              ? `<div class="card" style="margin-bottom:10px;padding:10px;border:1px solid #f8717144;background:#7f1d1d33">
                  <b style="color:#fecaca">⚠ Stock bajo / por agotar</b>
                  ${low.map((p) => `<div style="font-size:13px;margin-top:4px">${esc(String(p.descripcion||p.nombre||"").split("@@MOCKUP@@")[0])} → <b>${p.stock}</b></div>`).join("")}
                </div>`
              : "";
            const rowsHtml = list.length
              ? list.map((p) => {
                  const name = String(p.descripcion || p.nombre || "Producto").split("@@MOCKUP@@")[0];
                  const stock = p.stock != null && p.stock !== "" ? Number(p.stock) : "—";
                  const stockStyle = typeof stock === "number" && stock <= 3 ? "color:#f87171;font-weight:900" : "";
                  const foto = p.foto || p.url_foto || "";
                  return `<div class="card" style="margin-bottom:8px;padding:10px;display:grid;grid-template-columns:48px 1fr auto;gap:10px;align-items:center" data-prod-id="${esc(p.id||"")}">
                    ${foto ? `<img src="${esc(foto)}" style="width:48px;height:48px;object-fit:cover;border-radius:8px">` : `<div style="width:48px;height:48px;border-radius:8px;background:#ffffff14;display:grid;place-items:center;font-size:10px">—</div>`}
                    <div style="min-width:0">
                      <b style="font-size:14px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(name)}</b>
                      <span style="font-size:12px;opacity:.9">${String(p.tipo)==="servicio"?"🛠 Servicio":"📦 Producto"} · S/. ${Number(p.precio||0).toFixed(2)} · ${String(p.tipo)==="servicio"?"Cupos":"Stock"} <span style="${stockStyle}">${stock}</span></span>
                    </div>
                    <div style="display:flex;flex-direction:column;gap:4px">
                      <button type="button" class="action" data-edit-prod="${esc(p.id||"")}" style="padding:6px 10px;font-size:11px;background:#334155">Editar</button>
                      <button type="button" class="action" data-del-prod="${esc(p.id||"")}" style="padding:6px 10px;font-size:11px;background:#7f1d1d;color:#fecaca">Eliminar</button>
                    </div>
                  </div>`;
                }).join("")
              : `<p class="message">No hay productos. Pulsa <b>Añadir producto</b>.</p>`;
            return `<div class="form" id="products-list-view">
              ${tabsRow}
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
                <h4 style="margin:0">Productos</h4>
                <button type="button" class="action" id="btn-refresh-products" style="background:#334155;padding:8px 12px">↻</button>
              </div>
              <button type="button" class="action" data-cart-sub="config" style="width:100%;margin-bottom:8px;background:#1e293b;border:1px solid #38bdf855;font-weight:800">⚙ Configuración del carrito (formatos y stock)</button>
              <button type="button" class="submit" id="btn-add-product" style="width:100%;margin-bottom:10px;background:linear-gradient(135deg,#2563eb,#38bdf8)">＋ Añadir producto / servicio</button>
              ${alerts}
              <div id="products-live-list">${rowsHtml}</div>
              <p style="font-size:11px;opacity:.75;margin-top:8px">La lista se lee de la base de datos. Tras una venta, pulsa ↻ o vuelve a entrar a Productos.</p>
            </div>`;
          }

          if (subCart === "ventas" || subCart === "pedidos") {
            return `<div class="form">
              ${tabsRow}
              <h4 style="margin:0 0 8px">Pedidos pendientes</h4>
              <button type="button" class="action" id="btn-refresh-pedidos" style="width:100%;background:linear-gradient(135deg,#2563eb,#38bdf8);color:#fff;font-weight:900;padding:12px;margin-bottom:10px">↻ Actualizar</button>
              <p style="font-size:12px;opacity:.85;margin:0 0 10px"><b>Entregado</b> baja stock (o borra si era el último). <b>Cancelar</b> no toca stock.</p>
              <div id="ventas-box"><p class="message">Cargando pedidos…</p></div>
            </div>`;
          }
          if (subCart === "venta") {
            return `<div class="form">
              ${tabsRow}
              <h4 style="margin:0 0 6px">Venta directa</h4>
              <p style="font-size:12px;opacity:.85;margin:0 0 10px">Busca un producto, ajusta cantidad con + / − y pulsa <b>Vender</b>. Puedes buscar varios; no se borra la lista al buscar otro.</p>
              <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">
                <input type="text" id="venta-directa-input" placeholder="Buscar producto…" style="flex:1;min-height:44px;border-radius:12px;padding:10px 12px;border:1px solid #ffffff22;background:#0b1220;color:#fff">
                <button type="button" class="action" id="venta-mic" title="Voz" style="min-width:44px;background:#334155">🎙️</button>
                <button type="button" class="action" id="venta-buscar" style="background:linear-gradient(135deg,#2563eb,#38bdf8);font-weight:900">Buscar</button>
              </div>
              <div id="venta-directa-lista"></div>
              <div id="venta-directa-log" style="margin-top:10px;font-size:13px"></div>
            </div>`;
          }

          if (subCart === "config") {
            const formatsCfg = [
              ["carrito_lista", "Lista Pro (filas)"],
              ["carrito_grilla", "Grilla 2 columnas"],
              ["carrito_swipe", "Swipe · foto grande (tipo TikTok)"],
              ["carrito_hero", "Hero · foto XXL"],
              ["carrito_vitrina", "Vitrina / carrusel"],
              ["carrito_market", "Market (foto + fila)"],
            ];
            const cur = String(styleExtra.cart_formato || cartFmt || "carrito_lista");
            return `<div class="form">
              ${tabsRow}
              <h4 style="margin:0 0 8px">Configuración del carrito</h4>
              <p style="font-size:12px;opacity:.85;margin:0 0 12px">Aquí eliges cómo se ve la <b>sala de productos</b> en el perfil público (lo que ve el comprador). Los botones <b>+</b> / <b>−</b> e <b>Ir a pagar</b> siempre quedan.</p>
              <div id="cart-config-form" class="form">
                <div class="field"><label>Modelo franja chat (productos)</label>
                  <select name="franjaModelo">
                    <option value="carousel">1 · Carrusel fotos</option>
                    <option value="lista">2 · Lista + Ver</option>
                    <option value="compacta">3 · Fichas compactas</option>
                  </select>
                </div>
                <div class="field"><label>Formato de lista (perfil público)</label>
                  <select name="cartFormato">${formatsCfg.map(([v,l]) => `<option value="${v}" ${cur===v?"selected":""}>${l}</option>`).join("")}</select>
                </div>
                <div class="field"><label>Mostrar stock al público</label>
                  <select name="mostrarStock">
                    <option value="0" ${!showStock?"selected":""}>No (oculto)</option>
                    <option value="1" ${showStock?"selected":""}>Sí, visible</option>
                  </select>
                  <p style="font-size:11px;opacity:.75;margin:6px 0 0">Por defecto el comprador <b>no ve</b> el stock. Solo si eliges “Sí”.</p>
                </div>
                <div class="grid2"><div class="field"><label>Color del botón +</label><input name="cart_add_bg" type="color" value="${esc(styleExtra.cart_add_bg||"#36c98a")}"></div><div class="field"><label>Color del botón −</label><input name="cart_remove_bg" type="color" value="${esc(styleExtra.cart_remove_bg||"#e36b68")}"></div></div>
                <div class="grid2"><div class="field"><label>Fondo de Ir a pagar</label><input name="cart_pay_bg" type="color" value="${esc(styleExtra.cart_pay_bg||"#2fc87c")}"></div><div class="field"><label>Texto de Ir a pagar</label><input name="cart_pay_text" type="color" value="${esc(styleExtra.cart_pay_text||"#ffffff")}"></div></div>
                <label style="display:flex;gap:10px;align-items:center;font-weight:800;margin:12px 0;padding:12px;border-radius:12px;border:1px solid #ffffff18;background:#0b1220">
                  <input type="checkbox" name="permitirTomar" ${permitirTomar?"checked":""}>
                  <span>Activar botón <b>Tomar</b> en Venta directa<br><small style="font-weight:500;opacity:.85">Descuenta stock/gasto operativo sin registrar ganancia (uso interno / bodega).</small></span>
                </label>
                <label style="display:flex;gap:10px;align-items:flex-start;font-weight:800;margin:12px 0;padding:12px;border-radius:12px;border:1px solid #38bdf855;background:#0c4a6e33">
                  <input type="checkbox" name="avisarPedidos" id="chk-avisar-pedidos" ${avisarPedidos?"checked":""} style="margin-top:4px">
                  <span>Avisar pedidos nuevos (pitido + notificación)<br><small style="font-weight:500;opacity:.9">Al activarlo se pedirá permiso de notificaciones. Con el panel abierto, al llegar un pedido sonará un pitido y verás un aviso. Con la pantalla apagada el aviso del sistema depende del permiso del navegador.</small></span>
                </label>

                <div class="field" style="margin-bottom:12px; padding:12px; border-radius:12px; border:1px solid #38bdf855; background:#0c4a6e33">
                  <label style="color:#38bdf8; font-weight:800;">🔔 Sonido de alerta personalizado (Opcional)</label>
                  <input type="file" accept="audio/*,.mp3,.wav" id="custom-sound-file" style="width:100%; margin-top:8px; padding:8px; border-radius:12px; background:#0b1220; border:1px solid #ffffff33; color:#fff">
                  <small style="display:block; margin-top:6px; color:#94a3b8;">Sube un .mp3 o .wav corto. Reemplazará al pitido por defecto.</small>
                  <div id="custom-sound-status" style="font-size:12px; margin-top:6px; color:#4ade80;"></div>
                </div>
                
                <button type="button" class="submit" id="btn-save-cart-config" style="width:100%">Guardar configuración</button>
              </div>
            </div>`;
          }

          if (subCart === "finanzas") {
            const hoy = new Date().toISOString().slice(0, 10);
            const hace30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
            return `<div class="form">
              ${tabsRow}
              <h4 style="margin:0 0 10px">Finanzas</h4>
              <div class="account-tabs-wrap cart-tabs-wrap fin-tabs-celeste" style="margin-bottom:12px">
                <button type="button" class="tabs-nav" data-fin-tabs-dir="-1" aria-label="Anterior">‹</button>
                <div class="account-tabs cart-subtabs" id="fin-subtabs">
                  <button type="button" class="active" data-fin-tab="total">Resumen total</button>
                  <button type="button" data-fin-tab="producto">Por producto</button>
                  <button type="button" data-fin-tab="dia">Por día</button>
                </div>
                <button type="button" class="tabs-nav" data-fin-tabs-dir="1" aria-label="Siguiente">›</button>
              </div>
              <div class="grid2" style="margin-bottom:10px">
                <div class="field"><label>Desde</label><input type="date" id="fin-desde" value="${hace30}"></div>
                <div class="field"><label>Hasta</label><input type="date" id="fin-hasta" value="${hoy}"></div>
              </div>
              <div class="field"><label>Buscar producto</label>
                <input type="text" id="fin-prod-q" placeholder="Nombre del producto…">
              </div>
              <button type="button" class="action" id="btn-filtrar-fin" style="width:100%;margin-bottom:10px;background:linear-gradient(135deg,#38bdf8,#6366f1);font-weight:900">Aplicar filtros</button>
              <div id="finanzas-box"><p class="message">Cargando…</p></div>
              <button type="button" class="action" id="btn-pdf-finanzas" style="width:100%;margin-top:10px;background:linear-gradient(135deg,#16a34a,#4ade80);color:#052e16;font-weight:900">Exportar PDF</button>
              <button type="button" class="action" id="btn-refresh-finanzas" data-fin-action="refresh" style="width:100%;margin-top:10px;background:linear-gradient(135deg,#0ea5e9,#38bdf8);color:#0c4a6e;font-weight:900">↻ Actualizar</button>
              <button type="button" class="action" id="btn-reset-finanzas" data-fin-action="reset" style="width:100%;margin-top:8px;background:linear-gradient(135deg,#991b1b,#ef4444);color:#fff;font-weight:900">🗑 Reiniciar finanzas</button>
            </div>`;
          }
          if (subCart === "historial") {
            const hoy = new Date().toISOString().slice(0, 10);
            const hace30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
            return `<div class="form">
              ${tabsRow}
              <h4 style="margin:0 0 8px">Historial de pedidos</h4>
              <div class="grid2" style="margin-bottom:10px">
                <div class="field"><label>Desde</label><input type="date" id="hist-desde" value="${hace30}"></div>
                <div class="field"><label>Hasta</label><input type="date" id="hist-hasta" value="${hoy}"></div>
              </div>
              <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap">
                <button type="button" class="action" id="btn-filtrar-hist" style="flex:1;background:linear-gradient(135deg,#38bdf8,#6366f1);font-weight:900">Filtrar</button>
                <button type="button" class="action" id="btn-pdf-hist" style="flex:1;background:linear-gradient(135deg,#16a34a,#4ade80);color:#052e16;font-weight:900">Exportar PDF</button>
              </div>
              <div id="historial-box"><p class="message">Cargando historial…</p></div>
            </div>`;
          }
          return `<form id="products-form" class="form">
            ${tabsRow}
            <h4 style="margin:0 0 8px">Carrito de productos</h4>
            <p style="font-size:12px;opacity:.85;margin:0 0 12px">Hasta <b>${maxP}</b> productos. Foto con vista previa, precio, stock y descripción.</p>
            <div class="field"><label>Formato del carrito (perfil público)</label>
              <select name="cartFormato">${formats.map(([v,l]) => `<option value="${v}" ${String(cartFmt)===v || (String(cartFmt).includes("carrusel")&&v==="carrito_swipe") ? "selected" : ""}>${l}</option>`).join("")}</select>
            </div>
            <div class="field"><label>Mostrar stock al público</label>
              <select name="mostrarStock">
                <option value="1" ${showStock?"selected":""}>Sí, mostrar stock</option>
                <option value="0" ${!showStock?"selected":""}>No mostrar stock</option>
              </select>
            </div>
            <div class="field"><label>Fondo del carrito (JPG/PNG)</label>
              <input type="file" accept="image/*" data-cart-bg-file>
              <input type="hidden" name="cartFondo" value="${esc(cartBg)}">
              ${cartBg ? `<img src="${esc(cartBg)}" alt="Fondo" style="margin-top:8px;width:100%;max-height:100px;object-fit:cover;border-radius:10px;border:1px solid #fff2">` : ""}
            </div>
            <div id="product-list">${rows}</div>
            <button type="button" class="action" id="add-product" style="width:100%;margin:10px 0">+ Añadir producto</button>
            <div style="height:72px"></div>
            <button type="submit" class="submit cart-save-float" id="btn-guardar-carrito">Guardar carrito</button>
          </form>`;
        }

        


        if (tab === "opcion") {
          let o = { tipo: "texto", boton: "Extra", titulo: "", texto: "", imagen: "", color: "#38bdf8", size: 16, glow: true, items: [] };
          try {
            const j = JSON.parse(c.estilo_marco || "{}");
            if (j.opcion_extra) o = { ...o, ...j.opcion_extra };
          } catch (_) {}
          if (c.carta_diaria_activa && !o.tipo) o.tipo = "carta";
          const items = Array.isArray(o.items) && o.items.length ? o.items : [{ titulo: "", detalle: "", valor: "" }];
          const itemRows = items
            .map(
              (it, i) =>
                `<article class="card" data-op-item>
              <div class="field"><label>Título / evento ${i + 1}</label><input data-op-it-titulo value="${esc(it.titulo || "")}" placeholder="Ej. Concierto Lima"></div>
              <div class="field"><label>Fecha (giras)</label><input data-op-it-fecha type="date" value="${esc(it.fecha || "")}"></div>
              <div class="field"><label>Hora</label><input data-op-it-hora value="${esc(it.hora || "")}" placeholder="20:00"></div>
              <div class="field"><label>Lugar</label><input data-op-it-lugar value="${esc(it.lugar || "")}" placeholder="Arena, ciudad…"></div>
              <div class="field"><label>Detalle / nota</label><textarea data-op-it-detalle rows="2">${esc(it.detalle || "")}</textarea></div>
              <div class="field"><label>Valor / % (stats)</label><input data-op-it-valor value="${esc(String(it.valor ?? ""))}" placeholder="85"></div>
              <div class="field"><label>Gráfico</label>
                <select data-op-it-estilo>
                  <option value="barra" ${it.estilo !== "redondo" && it.estilo !== "vertical" ? "selected" : ""}>Barra</option>
                  <option value="redondo" ${it.estilo === "redondo" ? "selected" : ""}>Circular</option>
                  <option value="vertical" ${it.estilo === "vertical" ? "selected" : ""}>Vertical</option>
                </select>
              </div>
              <div class="field"><label>¿Entradas?</label>
                <select data-op-it-entrada>
                  <option value="0" ${!(it.entrada===true||it.entrada==="true"||it.entrada===1||it.entrada==="1")?"selected":""}>No</option>
                  <option value="1" ${(it.entrada===true||it.entrada==="true"||it.entrada===1||it.entrada==="1")?"selected":""}>Sí — al carrito</option>
                </select>
              </div>
              <div class="field"><label>Producto en carrito</label><input data-op-it-producto value="${esc(it.producto || "")}" placeholder="Nombre del producto"></div>
              <button type="button" class="action" data-op-item-remove>Quitar</button>
            </article>`,
            )
            .join("");
          return `<form id="opcion-form" class="form">
            <h4 style="margin:0 0 8px">Añadir opción al menú</h4>
            <p style="font-size:12px;opacity:.85;margin:0 0 12px">Un botón extra en tu WebPocket: texto, imagen, giras, stats, gráficos o carta del día.</p>
            <div class="field"><label>Nombre del botón</label><input name="boton" value="${esc(o.boton || "Extra")}" maxlength="24"></div>
            <div class="field"><label>Tipo de contenido</label>
              <select name="tipo" id="op-tipo">
                <option value="texto" ${o.tipo==="texto"?"selected":""}>Texto</option>
                <option value="imagen" ${o.tipo==="imagen"?"selected":""}>Imagen + texto</option>
                <option value="giras" ${o.tipo==="giras"?"selected":""}>Giras / fechas / itinerario</option>
                <option value="stats" ${o.tipo==="stats"?"selected":""}>Estadísticas (gamer / pro)</option>
                <option value="graficos" ${o.tipo==="graficos"?"selected":""}>Gráficos (% redondo o barras)</option>
                <option value="carta" ${o.tipo==="carta"?"selected":""}>Carta del día (menú)</option>
              </select>
            </div>
            <div class="field"><label>Título</label><input name="titulo" value="${esc(o.titulo || "")}"></div>
            <div class="field"><label>Texto</label><textarea name="texto" rows="3">${esc(o.texto || "")}</textarea></div>
            <div class="field"><label>Imagen (URL o subir abajo)</label>
              <input name="imagen" value="${esc(o.imagen || "")}" placeholder="https://…">
              <input type="file" accept="image/*" data-op-img-file style="margin-top:8px">
            </div>
            <div class="grid2">
              <div class="field"><label>Color del texto</label><input name="color" type="color" value="${esc(o.color || "#38bdf8")}"></div>
              <div class="field"><label>Tamaño letra</label>
                <select name="size">
                  ${[14,16,18,20,22,26].map((n)=>`<option value="${n}" ${Number(o.size)===n?"selected":""}>${n}px</option>`).join("")}
                </select>
              </div>
            </div>
            <label style="display:flex;gap:8px;align-items:center;font-weight:800;margin:8px 0"><input type="checkbox" name="glow" ${o.glow!==false?"checked":""}> Glow en el texto</label>
            <div id="op-carta-block" style="${o.tipo==="carta"?"":"display:none"}">
              <h4>Carta del día</h4>
              <div class="field"><label>Menú (nombre - precio, ej: Sopa - 8)</label>
                <textarea name="carta_texto" rows="5" placeholder="ENTRADAS&#10;Sopa de casa - 8&#10;SEGUNDOS&#10;Lomito al polo - 15&#10;(nombre - precio)">${esc(c.carta_diaria_texto || o.carta_texto || "")}</textarea>
              </div>
              <div class="field"><label>Mensaje extra</label><input name="carta_mensaje" value="${esc(c.carta_mensaje || "")}"></div>
              <div class="grid2">
                <div class="field"><label>Color del texto</label><input name="carta_color" type="color" value="${esc(o.carta_color || o.color || "#1a1a1a")}"></div>
                <div class="field"><label>Glow del texto</label><input name="carta_glow" type="color" value="${esc(o.carta_glow || "#fbbf24")}"></div>
              </div>
              <label style="display:flex;gap:8px;align-items:center;font-weight:800;margin:8px 0">
                <input type="checkbox" name="carta_glow_on" ${o.carta_glow_on!==false?"checked":""}> Activar glow en nombres
              </label>
              <div class="field"><label>Fondo carta (URL)</label><input name="carta_fondo" value="${esc(c.carta_diaria_fondo || "")}"></div>
              <div class="field"><label>Subir fondo</label><input type="file" accept="image/*" data-carta-fondo-file></div>
            </div>
            <div id="op-items-block" style="${["giras","stats","graficos"].includes(o.tipo)?"":"display:none"}">
              <h4>Ítems</h4>
              <div id="op-items">${itemRows}</div>
              <button type="button" class="action" id="op-item-add" style="width:100%;margin:8px 0">+ Añadir ítem</button>
            </div>
            <button type="submit" class="submit">Guardar opción</button>
            <button type="button" class="action" data-op-deactivate style="width:100%;margin-top:8px">Desactivar opción del menú</button>
          </form>`;
        }

        if (tab === "calendario") {
          if (!isBusiness) return `<p class="message">Solo para negocios.</p>`;
          let cal = {};
          let calMes = {};
          try {
            const j = JSON.parse(c.estilo_marco || "{}");
            cal = j.calendario || {};
            calMes = j.calendario_mes || {};
          } catch (_) {}
          const ym = state.calMonth || (() => {
            const n = new Date();
            return n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0");
          })();
          state.calMonth = ym;
          const [yy, mm] = ym.split("-").map(Number);
          const monthNames = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
          const first = new Date(yy, mm - 1, 1);
          const startDow = first.getDay(); // 0 sun
          const daysInMonth = new Date(yy, mm, 0).getDate();
          const monthKey = ym;
          const monthData = calMes[monthKey] || {};
          const today = new Date();
          const todayKey =
            today.getFullYear() === yy && today.getMonth() + 1 === mm
              ? String(today.getDate())
              : "";
          const dows = ["D", "L", "M", "X", "J", "V", "S"]
            .map((d) => `<div class="cal-dow">${d}</div>`)
            .join("");
          let cells = "";
          for (let i = 0; i < startDow; i++) cells += `<div class="cal-day muted"></div>`;
          for (let d = 1; d <= daysInMonth; d++) {
            const key = String(d);
            const info = monthData[key] || {};
            const st = info.estado || "libre";
            const cls =
              (st === "ocupado" ? "ocupado" : st === "parcial" ? "parcial" : "libre") +
              (String(d) === todayKey ? " today" : "");
            cells += `<button type="button" class="cal-day ${cls}" data-cal-pick="${key}" title="${esc(info.nota || st)}"><span>${d}</span>${info.horas && info.horas.length ? '<span class="dot"></span>' : ""}</button>`;
          }
          const pick = state.calDayPick || null;
          const pickInfo = pick ? monthData[pick] || { estado: "libre", horas: [], nota: "" } : null;
          const diasSem = [
            ["0", "Domingo"],
            ["1", "Lunes"],
            ["2", "Martes"],
            ["3", "Miércoles"],
            ["4", "Jueves"],
            ["5", "Viernes"],
            ["6", "Sábado"],
          ];
          const rows = diasSem
            .map(([k, lab]) => {
              const d = cal[k] || { abierto: k !== "0", inicio: "09:00", fin: "18:00", nota: "" };
              return `<article class="card" data-cal-day="${k}">
              <label style="display:flex;gap:8px;align-items:center;font-weight:800;margin-bottom:8px">
                <input type="checkbox" data-cal-abierto ${d.abierto !== false ? "checked" : ""}> ${lab}
              </label>
              <div class="grid2">
                <div class="field"><label>Desde</label><input type="time" data-cal-inicio value="${esc(d.inicio || "09:00")}"></div>
                <div class="field"><label>Hasta</label><input type="time" data-cal-fin value="${esc(d.fin || "18:00")}"></div>
              </div>
              <div class="field"><label>Nota</label><input data-cal-nota value="${esc(d.nota || "")}" placeholder="Ej. Solo con cita"></div>
            </article>`;
            })
            .join("");
          return `<div class="form">
            <h4 style="margin:0 0 6px">Calendario del mes</h4>
            <p style="font-size:12px;opacity:.85;margin:0 0 10px">Toca un día para marcarlo libre, ocupado o parcial (horas concretas).</p>
            <div class="cal-month-nav">
              <button type="button" class="action" data-cal-nav="-1">‹</button>
              <b>${monthNames[mm - 1]} ${yy}</b>
              <button type="button" class="action" data-cal-nav="1">›</button>
            </div>
            <div class="cal-legend">
              <span><i style="background:#22c55e"></i> Libre</span>
              <span><i style="background:#fbbf24"></i> Parcial</span>
              <span><i style="background:#f87171"></i> Ocupado</span>
            </div>
            <div class="cal-grid">${dows}${cells}</div>
            ${
              pick
                ? `<div class="card" id="cal-day-editor" data-edit-day="${esc(pick)}">
              <b>Día ${esc(pick)} · ${monthNames[mm - 1]}</b>
              <div class="field" style="margin-top:8px"><label>Estado</label>
                <select data-day-estado>
                  <option value="libre" ${(pickInfo.estado || "libre") === "libre" ? "selected" : ""}>Libre / disponible</option>
                  <option value="parcial" ${pickInfo.estado === "parcial" ? "selected" : ""}>Ocupado en ciertas horas</option>
                  <option value="ocupado" ${pickInfo.estado === "ocupado" ? "selected" : ""}>Ocupado todo el día</option>
                </select>
              </div>
              <div class="field"><label>Horas ocupadas (si parcial)</label>
                <input data-day-horas value="${esc((pickInfo.horas || []).join(", "))}" placeholder="Ej. 09:00-12:00, 15:00-17:00">
              </div>
              <div class="field"><label>Nota</label>
                <input data-day-nota value="${esc(pickInfo.nota || "")}" placeholder="Ej. Cita médica / evento">
              </div>
              <button type="button" class="action" data-day-apply style="width:100%">Aplicar a este día</button>
            </div>`
                : `<p class="message">Selecciona un día del mes para editarlo.</p>`
            }
            <hr style="border:0;border-top:1px solid #ffffff22;margin:16px 0">
            <h4 style="margin:0 0 8px">Horario semanal de atención</h4>
            <p style="font-size:12px;opacity:.85;margin:0 0 10px">Horario base de cada día de la semana (siempre visible).</p>
            <form id="calendario-form">
              ${rows}
              <button type="submit" class="submit" style="margin-top:12px">Guardar horario y calendario</button>
            </form>
          </div>`;
        }

        if (tab === "ia") {
          const ai = a.ai || {};
          let pers = ai.personalidad || c.ia_personalidad || "profesional";
          let voz = "mujer";
          let chatBandBg = "#e8eef5";
          let chatBandText = "#0f172a";
          let chatBandSub = "#334155";
          let chatBandSize = "13";
          let chatBandBorder = "#38bdf8";
          let chatBandBorderW = "0";
          let chatBandTitle = "Productos";
          let chatBandTitleColor = "#ffffff";
          let chatBandOpacity = "0.92";
          let chatBandRadius = "0";
          let chatBandStyle = "solid";
          let chatInputBg = "#0b1220";
          let iaSaludo = false;
          let avatarShow = false;
          let avatarReady = false;
          let iaFuentes = { productos: true, subastas: false, informacion: false };
          let avatarBase = "";
          let avatarType = "frames";
          let avatarStaticUrl = "";
          try {
            const j = JSON.parse(c.estilo_marco || "{}");
            if (j.ia_personalidad) pers = j.ia_personalidad;
            if (j.ia_voz) voz = j.ia_voz;
            if (!ai.prompt && j.ia_prompt) ai.prompt = j.ia_prompt;
            if (!ai.conocimiento && j.ia_conocimiento) ai.conocimiento = j.ia_conocimiento;
            if (j.avatar_show === true || j.avatar_show === "true" || j.avatar_show === 1) avatarShow = true;
            if (j.ia_sin_voz === true || j.ia_sin_voz === "true" || j.ia_sin_voz === 1) { /* handled via voz silencio */ }
            if (j.ia_voz === "silencio") voz = "silencio";
            if (j.avatar_ready === true || j.avatar_ready === "true" || j.avatar_ready === 1) avatarReady = true;
            if (j.avatar_base) avatarBase = String(j.avatar_base);
            if (j.avatar_type === "imagen") avatarType = "imagen";
            if (j.avatar_static_url) avatarStaticUrl = String(j.avatar_static_url);
            if (j.ia_avatar_modo === "modo2") avatarMode = "modo2";
            if (j.chat_band_bg) chatBandBg = j.chat_band_bg;
            if (j.chat_band_text) chatBandText = j.chat_band_text;
            if (j.chat_band_sub) chatBandSub = j.chat_band_sub;
            if (j.chat_band_size) chatBandSize = String(j.chat_band_size);
            if (j.chat_band_border) chatBandBorder = j.chat_band_border;
            if (j.chat_band_border_w != null) chatBandBorderW = String(j.chat_band_border_w);
            if (j.chat_band_title) chatBandTitle = j.chat_band_title;
            if (j.chat_band_title_color) chatBandTitleColor = j.chat_band_title_color;
            if (j.chat_band_opacity != null) chatBandOpacity = String(j.chat_band_opacity);
            if (j.chat_band_radius != null) chatBandRadius = String(j.chat_band_radius);
            if (j.chat_band_style) chatBandStyle = j.chat_band_style;
            if (j.chat_input_bg) chatInputBg = j.chat_input_bg;
            if (j.ia_saludo === true || j.ia_saludo === "true" || j.ia_saludo === 1) iaSaludo = true;
            if (j.ia_fuentes && typeof j.ia_fuentes === "object") iaFuentes = { productos: j.ia_fuentes.productos !== false, subastas: j.ia_fuentes.subastas === true, informacion: j.ia_fuentes.informacion === true };
          } catch (_) {}
          if (c.ia_voz) voz = c.ia_voz;
          const opts = [
            ["alegre", "Alegre / amigable"],
            ["profesional", "Profesional"],
            ["comprensivo", "Comprensivo / empático"],
            ["vendedor", "Vendedor / persuasivo"],
            ["enojado", "Directo / enérgico"],
            ["serio", "Serio / formal"],
            ["divertido", "Divertido / con humor"],
            ["neutro", "Neutro / equilibrado"],
          ];
                    const voces = [
            ["nova", "🎙️ Femenina (Realista - Nova)"],
            ["shimmer", "🎙️ Femenina suave (Realista - Shimmer)"],
            ["alloy", "🎙️ Neutra (Realista - Alloy)"],
            ["echo", "🎙️ Masculina (Realista - Echo)"],
            ["onyx", "🎙️ Masculina grave (Realista - Onyx)"],
            ["fable", "🎙️ Narradora (Realista - Fable)"],
            ["silencio", "🔇 Sin voz (Solo texto)"]
          ];
          const iaSub = state.iaSub || "info";
          return `<form id="ia-form" class="form">
            <h4 style="margin:0 0 8px">Chat IA</h4>
            <div class="account-tabs-wrap cart-tabs-wrap" style="margin-bottom:12px" id="ia-tabs-bar">
              <button type="button" class="tabs-nav" data-ia-tabs-dir="-1">‹</button>
              <div class="account-tabs cart-subtabs" id="ia-subtabs">
                <button type="button" class="ia-sub-btn ${iaSub==="info"?"active":""}" data-ia-sub="info">Información</button>
                <button type="button" class="ia-sub-btn ${iaSub==="apariencia"?"active":""}" data-ia-sub="apariencia">Apariencia</button>
                <button type="button" class="ia-sub-btn ${iaSub==="config"?"active":""}" data-ia-sub="config">Configuración</button>
              </div>
              <button type="button" class="tabs-nav" data-ia-tabs-dir="1">›</button>
            </div>
            <div class="ia-panel" data-ia-panel="info" style="display:${iaSub==="info"?"block":"none"}">
            <p style="font-size:12px;opacity:.85;margin:0 0 12px">Prompt, personalidad y conocimiento del asistente.</p>
            <div class="field">
              <label>Personalidad</label>
              <select name="personalidad">
                ${opts.map(([v,l]) => `<option value="${v}" ${pers===v?"selected":""}>${l}</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label>Prompt / instrucciones (cómo debe comportarse)</label>
              <textarea name="prompt" rows="4" placeholder="Ej. Eres asesora financiera de este negocio. Habla en español, sé clara y no inventes datos…">${esc(ai.prompt || c.ia_prompt || "")}</textarea>
            </div>
            <div class="field">
              <label>Conocimiento extra (datos que puede usar)</label>
              <textarea name="knowledge" rows="5" placeholder="Horarios, precios, servicios, políticas… Lo que no esté aquí, dirá que no lo sabe.">${esc(ai.conocimiento || c.ia_conocimiento || "")}</textarea>
            </div>
            <div class="card"><b>Qué información puede consultar</b><label class="checkline"><input type="checkbox" name="ia_fuente_productos" ${iaFuentes.productos ? "checked" : ""}> Productos y servicios</label><label class="checkline"><input type="checkbox" name="ia_fuente_subastas" ${iaFuentes.subastas ? "checked" : ""}> Subastas</label><label class="checkline"><input type="checkbox" name="ia_fuente_informacion" ${iaFuentes.informacion ? "checked" : ""}> Información del cliente</label></div>
            <p class="message" style="font-size:11px">La IA no copia el prompt: lo usa como guía y responde con sus palabras.</p>
            </div><!-- fin info -->
            <div class="ia-panel" data-ia-panel="apariencia" style="display:${iaSub==="apariencia"?"block":"none"}">
            <p style="font-size:12px;opacity:.85;margin:0 0 10px">Estilo de la franja de productos en el chat.</p>
            <div class="card" id="preview-chat-band" style="margin-bottom:12px;padding:10px;background:#07101e;border:1px solid #ffffff22">
              <p style="font-size:11px;opacity:.75;margin:0 0 8px">Vista previa franja</p>
              <div id="pv-band" style="border-radius:${esc(chatBandRadius)}px;background:${esc(chatBandBg)};opacity:${esc(chatBandOpacity)};padding:8px;margin-bottom:8px;overflow:hidden">
                <div id="pv-band-title" style="font-weight:900;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:${esc(chatBandTitleColor)};margin:0 0 6px">${esc(chatBandTitle || "Productos")}</div>
                <div style="display:flex;align-items:center;gap:8px">
                  <div style="width:64px;height:56px;border-radius:8px;background:#94a3b8;flex-shrink:0"></div>
                  <div>
                    <div id="pv-band-name" style="font-weight:900;font-size:${esc(chatBandSize)}px;color:${esc(chatBandText || '#0f172a')}">Pizza Regular</div>
                    <div id="pv-band-price" style="font-size:${Math.max(10, Number(chatBandSize)-2)}px;color:${esc(chatBandSub || '#334155')}">S/. 5.00</div>
                  </div>
                </div>
              </div>
              <div id="pv-input" style="height:40px;border-radius:20px;background:${esc(chatInputBg)};border:1px solid #ffffff33;display:flex;align-items:center;padding:0 14px;color:#94a3b8;font-size:12px">Escribe o toca el micrófono…</div>
            </div>
            <div class="grid2">
              <div class="field"><label>Color franja (fondo)</label>
                <input type="color" name="chat_band_bg" value="${esc(chatBandBg)}" data-live-preview="chat">
              </div>
              <div class="field"><label>Color nombre producto</label>
                <input type="color" name="chat_band_text" value="${esc(chatBandText || '#0f172a')}" data-live-preview="chat">
              </div>
            </div>
            <div class="grid2">
              <div class="field"><label>Color precio / subtítulo</label>
                <input type="color" name="chat_band_sub" value="${esc(chatBandSub || '#334155')}" data-live-preview="chat">
              </div>
              <div class="field"><label>Tamaño letra producto</label>
                <input type="range" name="chat_band_size" min="11" max="22" step="1" value="${esc(chatBandSize)}" data-live-preview="chat">
                <small id="pv-band-size-lab">${esc(chatBandSize)}px</small>
              </div>
            </div>
            <div class="grid2">
              <div class="field"><label>Color borde tarjeta producto</label>
                <input type="color" name="chat_band_border" value="${esc(chatBandBorder)}" data-live-preview="chat">
              </div>
              <div class="field"><label>Grosor del borde (0–8)</label>
                <input type="range" name="chat_band_border_w" min="0" max="8" step="1" value="${esc(chatBandBorderW)}" data-live-preview="chat">
                <small id="pv-border-w-lab">${esc(chatBandBorderW)}px</small>
              </div>
            </div>
            <div class="field"><label>Título de la franja</label>
              <input type="text" name="chat_band_title" value="${esc(chatBandTitle)}" placeholder="Productos" data-live-preview="chat" maxlength="40">
            </div>
            <div class="grid2">
              <div class="field"><label>Color del título</label>
                <input type="color" name="chat_band_title_color" value="${esc(chatBandTitleColor)}" data-live-preview="chat">
              </div>
              <div class="field"><label>Diseño de franja</label>
                <select name="chat_band_style" data-live-preview="chat">
                  <option value="solid" ${chatBandStyle==="solid"?"selected":""}>Sólido</option>
                  <option value="glass" ${chatBandStyle==="glass"?"selected":""}>Vidrio / transparente</option>
                  <option value="gradient" ${chatBandStyle==="gradient"?"selected":""}>Degradé</option>
                </select>
              </div>
            </div>
            <div class="grid2">
              <div class="field"><label>Transparencia (opacidad)</label>
                <input type="range" name="chat_band_opacity" min="0.35" max="1" step="0.05" value="${esc(chatBandOpacity)}" data-live-preview="chat">
                <small id="pv-band-op-lab">${esc(chatBandOpacity)}</small>
              </div>
              <div class="field"><label>Esquinas redondeadas</label>
                <input type="range" name="chat_band_radius" min="0" max="24" step="1" value="${esc(chatBandRadius)}" data-live-preview="chat">
                <small id="pv-band-rad-lab">${esc(chatBandRadius)}px</small>
              </div>
            </div>
            <div class="field"><label>Fondo caja de texto del chat</label>
              <input type="color" name="chat_input_bg" value="${esc(chatInputBg)}" data-live-preview="chat">
            </div>
            <label style="display:flex;gap:8px;align-items:center;font-weight:800;margin:8px 0 12px;font-size:13px">
              <input type="checkbox" name="ia_saludo" ${iaSaludo?"checked":""}> Que la IA salude al iniciar el chat
            </label>
            <p style="font-size:11px;opacity:.8;margin:0 0 12px">Título, colores, transparencia y diseño de la franja se guardan en tu estilo (preferencias visuales).</p>
            </div><!-- fin apariencia -->
            <div class="ia-panel" data-ia-panel="config" style="display:${iaSub==="config"?"block":"none"}">
            <p style="font-size:12px;opacity:.85;margin:0 0 10px">Voz del avatar y carga de fotogramas (solo perfil público del chat).</p>
            <div class="field">
              <label>Voz del avatar</label>
              <select name="ia_voz">
                ${voces.map(([v,l]) => `<option value="${v}" ${voz===v?"selected":""}>${l}</option>`).join("")}
              </select>
            </div>
            <p style="font-size:11px;opacity:.8;margin:0 0 12px">Voces OpenRouter (realistas) o del navegador (gratis). Elige <b>Sin voz</b> para que solo responda con texto.</p>
            <label style="display:flex;gap:10px;align-items:center;font-weight:800;margin:8px 0 12px;padding:12px;border-radius:12px;border:1px solid #fbbf2455;background:#42200633">
              <input type="checkbox" name="ia_sin_voz" ${voz==="silencio"?"checked":""}>
              <span>Sin voz de contestación (solo texto en el chat)</span>
            </label>
            <label style="display:flex;gap:10px;align-items:flex-start;font-weight:800;margin:12px 0;padding:12px;border-radius:12px;border:1px solid #38bdf855;background:#0c4a6e33">
              <input type="checkbox" name="avatar_show" ${avatarShow?"checked":""} style="margin-top:4px">
              <span>Mostrar avatar animado en el chat público<br><small style="font-weight:500;opacity:.9">Solo se ve en el perfil público, en el chat. Si no hay fotos subidas, el visitante verá “No hay avatar”.</small></span>
            </label>
            
            
            <div class="field" style="border:1px solid #334155;border-radius:14px;padding:12px;margin:12px 0">
              <label for="ia-avatar-type">Avatar del chat</label>
              <select id="ia-avatar-type" name="ia_avatar_type" style="width:100%;margin:6px 0 12px">
                <option value="frames" ${avatarType !== "imagen" ? "selected" : ""}>Avatar animado (13 imágenes)</option>
                <option value="imagen" ${avatarType === "imagen" ? "selected" : ""}>Imagen fija JPG</option>
              </select>
              <div data-avatar-mode-group="frames" style="${avatarType === "imagen" ? "display:none" : ""}">
                <label>Avatar sincronizado por vocales (13 JPG, 720 × 1000 px)</label>
                <p style="font-size:11px;opacity:.8;margin:0 0 8px">Selecciona los 13 archivos: neutral.jpg, vocal_a/e/i/o/u.jpg, vocal2_a/e/i/o/u.jpg, respuesta_si.jpg y respuesta_no.jpg. Cada imagen debe medir exactamente 720 × 1000 px.</p>
                <input type="file" id="avatar-files" accept=".jpg,.jpeg,image/jpeg" multiple style="width:100%;margin-bottom:8px">
                <button type="button" class="submit" id="btn-upload-avatar" style="width:100%;background:#7c3aed">Cargar avatar</button>
                <button type="button" class="action" id="btn-clear-avatar" style="width:100%;margin-top:8px;background:#7f1d1d;color:#fecaca;font-weight:900">Limpiar avatares del storage</button>
              </div>
              <div data-avatar-mode-group="imagen" style="${avatarType !== "imagen" ? "display:none" : ""}">
                <label for="avatar-static-url">Enlace directo a una imagen JPG</label>
                <input type="url" id="avatar-static-url" name="avatar_static_url" value="${esc(avatarStaticUrl)}" placeholder="https://…/avatar.jpg" style="width:100%;margin:6px 0 10px">
                <label for="avatar-static-file">O subir una imagen JPG</label>
                <input type="file" id="avatar-static-file" accept=".jpg,.jpeg,image/jpeg" style="width:100%;margin:6px 0">
                <button type="button" class="submit" id="btn-upload-static-avatar" style="width:100%;background:#7c3aed">Subir imagen JPG</button>
              </div>
              <div id="avatar-upload-status" style="font-size:12px;margin-top:8px;opacity:.9">${avatarReady ? "✓ Avatar cargado y listo" : "Sin avatar cargado aún"}</div>
            </div>
            <label style="display:flex;gap:10px;align-items:center;font-weight:800;margin:12px 0">
              <input type="checkbox" name="ia_saludo" ${iaSaludo?"checked":""}>
              <span>Saludar al iniciar el chat</span>
            </label>
            </div><!-- fin config -->
            <button type="submit" class="submit" style="margin-top:12px">Guardar IA</button>
          </form>`;
        }

        if (tab === "valoraciones") {
          if (!isBusiness) return `<p class="message">Solo para negocios.</p>`;
          const vals=Array.isArray(state.account?.valoraciones)?state.account.valoraciones:[];
          return `<div class="form"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h4 style="margin:0">Puntos y valoraciones</h4><button type="button" class="secondary" data-refresh-valuaciones>Actualizar</button></div><p class="message ok">Servicio activo. Valoraciones recibidas: ${vals.length}.</p><div class="stack">${vals.map(v=>`<article class="card"><b>${esc(v.nombre||"Cliente")} · ${"★".repeat(Math.max(0,Math.min(5,Number(v.puntaje)||0)))}</b><p>${esc(v.comentario||"")}</p><small>${esc(v.created_at?new Date(v.created_at).toLocaleString():"")}</small></article>`).join("")||"<p>Aún no hay opiniones publicadas.</p>"}</div></div>`;
        }

                return `<p class="message">Sección no disponible.</p>`;
      }

function daysLeft(c) {
        if (!c?.fecha_fin) return null;
        const end = new Date(c.fecha_fin).getTime();
        if (Number.isNaN(end)) return null;
        return Math.ceil((end - Date.now()) / 86400000);
      }
      function isExpiredPaused(c) {
        const d = daysLeft(c);
        return d != null && d < -3;
      }
      function planMonths(c) {
        return Number(c?.plan_meses || 3) || 3;
      }
      function proratePrice(base, c) {
        const days = daysLeft(c);
        const totalDays = planMonths(c) * 30;
        if (days == null || totalDays <= 0) return Number(base || 0);
        return Math.round((Number(base || 0) * days / totalDays) * 100) / 100;
      }
      function planPrice(plans, tipo, field) {
        const list = plans || [];
        const p = list.find((x) => String(x.tipo_perfil || "").toUpperCase() === String(tipo || "").toUpperCase()) || list[0] || {};
        return Number(p[field] || 0);
      }
      function accountSheet() {
        const a = state.account || {},
          c = a.client || {},
          isBusiness = c.tipo_perfil === "NEGOCIO",
          pending = !c.activo;
        if (state.auth?.role === "admin") return adminSheet();
        return `<aside class="overlay open"><section class="sheet sheet-access sheet-account"><div class="sheet-head"><div><span class="eyebrow">MI WEBPOCKET</span><h3>${esc(c.nombre || c.negocio || state.auth?.client?.nombre || "Mi perfil")}</h3></div><button class="close" data-close>×</button></div>${pending ? '<p class="message" style="margin:6px 12px;font-size:12px">Pendiente de validación de pago. El perfil público se activa al aprobar.</p>' : ""}
        ${(() => {
          const d = daysLeft(c);
          if (d == null) return "";
          const hasta = c.fecha_fin ? new Date(c.fecha_fin).toLocaleDateString() : "";
          let color = "#facc15";
          if (d < 0 || d <= 3) color = "#ef4444";
          else if (d <= 7) color = "#f87171";
          else if (d <= 30) color = "#fbbf24";
          const expired = d < -3;
          const label =
            d < 0
              ? Math.abs(d) + " días vencido"
              : d + " días restantes" + (hasta ? " · hasta " + hasta : "");
          return (
            '<div class="days-left-banner days-left-inline' +
            (d <= 3 || d < 0 ? " days-critical" : "") +
            '" style="--dl:' +
            color +
            '"><span class="days-left-line" style="color:' +
            color +
            '">' +
            label +
            (expired ? " · pausada" : "") +
            "</span></div>"
          );
        })()}<div class="account-tabs-wrap">
          <button type="button" class="tabs-nav" data-tabs-dir="-1" aria-label="Anterior">‹</button>
          <div class="account-tabs" id="account-tabs">${[
          "qr:QR", "info:Información", "colors:Aspecto",
          ...(isBusiness ? ["carrito:Productos/serv.", "subastas:Subastas"] : ["servicios:Productos/serv."]),
          "ia:IA", "questions:Preguntas", "media:Medios", "valoraciones:Opiniones",
          ...(!isBusiness ? ["presentacion:Botones de presentación"] : []),
          "opcion:Adicionales", "avisos:Avisos", "base_datos:Base de datos",
          "calendario:Disponibilidad", "config:Configuración"
        ].map((x)=>{const [id,lab]=x.split(":");const on=(state.accountTab||"qr")===id?"active":"";return `<button type="button" class="${on}" data-account-tab="${id}">${lab}</button>`;}).join("")}</div>
          <button type="button" class="tabs-nav" data-tabs-dir="1" aria-label="Siguiente">›</button>
        </div><div id="account-body">${accountTab(state.accountTab || "qr")}</div>
        <button type="button" class="fab-scroll-top" data-scroll-top title="Subir">↑</button>
        </section></aside>`;
      }
      function adminSheet() {
        const a = state.account || {},
          clients = a.clients || [],
          payments = a.payments || [];
        const tab = state.adminTab || "usuarios";
        const tabs = `<div class="admin-tabs"><button class="${tab === "usuarios" ? "active" : ""}" data-admin-tab="usuarios">Usuarios</button><button class="${tab === "precios" ? "active" : ""}" data-admin-tab="precios">Precios</button></div>`;
        if (tab === "precios") {
          return `<aside class="overlay open"><section class="sheet"><div class="sheet-head"><div><span class="eyebrow">ADMINISTRACIÓN</span><h3>Precios mensuales</h3></div><button class="close" data-close>×</button></div>${tabs}<div class="card"><h4>S/ 30 al mes</h4><p>Incluye las funciones del perfil. Chat IA es opcional: suma S/ 10 al mes (total S/ 40 mensuales).</p><p>La activación de IA se gestiona desde el panel de administrador. Los demás módulos están incluidos.</p></div><div class="form">${(a.plans || []).length ? (a.plans || []).map(
              (p) =>
                `<div class="card"><b>${esc(p.tipo_perfil || "Plan")} · ${Number(p.duracion_meses || 1)} meses</b><p>Sin IA: S/ ${Number(p.duracion_meses||1)*30}. Con IA: S/ ${Number(p.duracion_meses||1)*40}.</p></div>`
            ).join("") : '<p class="message">No hay planes en la tabla <b>planes</b>.</p>'}</div></section></aside>`;
        }
        const gratis = state.account?.registro_gratis || state.registroGratis;
        const selected = state.adminSelected
          ? clients.find((x) => String(x.codigo_cliente) === String(state.adminSelected))
          : null;
        const qSearch = String(state.adminSearch || "").trim().toLowerCase();
        const clientsFiltered = qSearch
          ? clients.filter((c) => {
              const blob = [c.nombre, c.negocio, c.usuario, c.codigo_cliente, c.tipo_perfil]
                .map((x) => String(x || "").toLowerCase())
                .join(" ");
              return blob.includes(qSearch);
            })
          : clients;
        const clientCards = clientsFiltered.length
          ? clientsFiltered
              .map((c) => {
                const name = c.nombre || c.negocio || c.usuario || c.codigo_cliente || "Cliente";
                const on = String(state.adminSelected) === String(c.codigo_cliente) ? "active" : "";
                const st = c.activo ? "Activo" : "Pendiente";
                const codeC = String(c.codigo_cliente || "");
                const pendN = payments.filter((p) => {
                  const pc = String(p.codigo_cliente || p.codigo || "");
                  const stP = String(p.estado_pago || p.estado || "").toUpperCase();
                  return pc === codeC && (stP.includes("PEND") || stP.includes("REVISION") || stP.includes("REVIEW"));
                }).length;
                const dLeft = typeof daysLeft === "function" ? daysLeft(c) : null;
                const daysTxt = dLeft == null ? "" : (dLeft < 0 ? "vencido " + Math.abs(dLeft) + "d" : dLeft + "d");
                return `<button type="button" class="admin-client-row ${on}" data-admin-detail="${esc(c.codigo_cliente)}">
                  <span class="acr-name">${esc(name)}${pendN ? ' <span style="color:#fbbf24;font-size:11px">(' + pendN + ' pet.)</span>' : ""}</span>
                  <span class="acr-meta">${esc(c.tipo_perfil || "—")} · ${st}${daysTxt ? " · " + daysTxt : ""}</span>
                  <span class="acr-code">${esc(c.codigo_cliente || "")}</span>
                </button>`;
              })
              .join("")
          : `<p class="message">${qSearch ? "Sin resultados para esa búsqueda." : "No hay clientes registrados."}</p>`;

        let detailHtml = '<p class="message">Toca un cliente de la lista para ver activaciones, adicionales y vouchers.</p>';
        if (selected) {
          const code = selected.codigo_cliente;
          const pays = payments.filter((p) => {
            const pc = String(p.codigo_cliente || p.codigo || p.cliente || "").trim();
            return pc === String(code).trim() || pc.toUpperCase() === String(code).trim().toUpperCase();
          }).sort((a, b) => {
            const sa = String(a.estado_pago || "").toUpperCase();
            const sb = String(b.estado_pago || "").toUpperCase();
            const pa = sa.includes("PEND") ? 0 : 1;
            const pb = sb.includes("PEND") ? 0 : 1;
            if (pa !== pb) return pa - pb;
            return String(b.created_at || b.fecha || "").localeCompare(String(a.created_at || a.fecha || ""));
          });
          const url = selected.activo ? publicProfileUrl(code) : "";
          const iaOn = String(selected.modalidad || "").toUpperCase().includes("IA");
          const cartOn = String(selected.tipo_perfil || "").toUpperCase() === "NEGOCIO" || !!selected.carrito_activo;
          let cartaOn = !!selected.carta_diaria_activa;
          try {
            if (!cartaOn && String(selected.estilo_marco || "").startsWith("{"))
              cartaOn = !!JSON.parse(selected.estilo_marco).carta_diaria;
          } catch (_) {}
          const isBiz = String(selected.tipo_perfil || "").toUpperCase() === "NEGOCIO";
          const name = selected.nombre || selected.negocio || selected.usuario || code;


          let paysHtml = '<p style="font-size:12px">Sin vouchers para este cliente.</p>';
          const pagoSelId = state.adminPagoId != null ? String(state.adminPagoId) : "";
          const pagoSel = pays.find((p, pIdx) => {
            const id = String(p.id || p.id_pago || p.pago_id || ("idx-" + pIdx));
            return id === pagoSelId;
          }) || null;

          const parsePagoNotas = (p) => {
            const raw = p.notas || p.nota || p.comentario || p.descripcion || p.detalle || "";
            let notas = typeof raw === "object" ? JSON.stringify(raw) : String(raw || "");
            let msg = "";
            let f1 = "";
            let f2 = "";
            let voucher = String(p.url_comprobante || "");
            // 1) JSON
            try {
              const j = typeof raw === "object" ? raw : JSON.parse(notas);
              if (j && typeof j === "object") {
                msg = String(j.mensaje || j.msg || j.message || "");
                f1 = String(j.foto1 || j.foto_1 || j.photo1 || "");
                f2 = String(j.foto2 || j.foto_2 || j.photo2 || "");
                if (j.voucher) voucher = String(j.voucher);
                return { notas, f1, f2, msg, voucher, tipo: j.tipo || "" };
              }
            } catch (_) {}
            // 2) texto clave:valor
            const grab = (key) => {
              const m = notas.match(new RegExp(key + ":([^|]+)"));
              return m ? m[1].trim() : "";
            };
            msg = grab("msg");
            const msgb64 = grab("msgb64");
            if (msgb64) {
              try {
                msg = decodeURIComponent(escape(atob(msgb64)));
              } catch (_) {}
            }
            f1 = grab("foto1");
            f2 = grab("foto2");
            return { notas, f1, f2, msg, voucher, tipo: "" };
          };

          if (pagoSel) {
            // DETALLE de una petición — siempre 3 bloques: mensaje, fotos, voucher
            const id = String(pagoSel.id || pagoSel.id_pago || pagoSel.pago_id || "");
            const st = pagoSel.estado_pago || "-";
            const info = parsePagoNotas(pagoSel);
            const vu = info.voucher || pagoSel.url_comprobante || "";
            paysHtml =
              '<button type="button" class="action" data-admin-pago-back style="width:100%;margin-bottom:10px">← Lista de peticiones</button>' +
              '<article class="card" style="margin-bottom:10px;padding:12px;border:1px solid #f8717166;background:#7f1d1d28" style="padding:14px">' +
              '<p class="eyebrow" style="margin:0 0 6px">PETICIÓN</p>' +
              '<b style="font-size:15px;display:block;margin-bottom:4px">' +
              esc(st) +
              "</b>" +
              '<p style="font-size:11px;opacity:.8;margin:0 0 14px">' +
              esc(pagoSel.created_at || pagoSel.fecha_envio || "") +
              "</p>" +
              // 1 MENSAJE
              '<div style="margin:0 0 12px;padding:12px;border-radius:12px;background:#1c1408;border:1px solid #fbbf2444">' +
              '<p style="margin:0 0 6px;font-size:11px;font-weight:800;color:#fbbf24;text-transform:uppercase">1 · Mensaje del cliente</p>' +
              (info.msg
                ? '<p style="margin:0;font-size:14px;font-weight:700;line-height:1.45;color:#fef3c7;white-space:pre-wrap">' +
                  esc(info.msg) +
                  "</p>"
                : '<p style="margin:0;opacity:.75;font-size:13px">No dejó mensaje en esta solicitud.</p>') +
              "</div>" +
              // 2 FOTOS
              '<div style="margin:0 0 12px;padding:12px;border-radius:12px;background:#0a1628;border:1px solid #38bdf844">' +
              '<p style="margin:0 0 8px;font-size:11px;font-weight:800;color:#38bdf8;text-transform:uppercase">2 · Fotos de referencia</p>' +
              (info.f1 || info.f2
                ? '<div style="display:flex;flex-direction:column;gap:10px">' +
                  (info.f1
                    ? '<div><p style="margin:0 0 6px;font-size:12px;font-weight:700">Foto 1</p>' +
                      '<a href="' +
                      esc(info.f1) +
                      '" target="_blank" rel="noreferrer"><img src="' +
                      esc(info.f1) +
                      '" alt="Foto 1" style="width:100%;max-height:180px;object-fit:contain;border-radius:10px;background:#000;border:1px solid #fff2"></a>' +
                      '<a class="action" href="' +
                      esc(info.f1) +
                      '" target="_blank" rel="noreferrer" style="display:flex;margin-top:6px;text-decoration:none;justify-content:center">Abrir foto 1</a></div>'
                    : "") +
                  (info.f2
                    ? '<div><p style="margin:0 0 6px;font-size:12px;font-weight:700">Foto 2</p>' +
                      '<a href="' +
                      esc(info.f2) +
                      '" target="_blank" rel="noreferrer"><img src="' +
                      esc(info.f2) +
                      '" alt="Foto 2" style="width:100%;max-height:180px;object-fit:contain;border-radius:10px;background:#000;border:1px solid #fff2"></a>' +
                      '<a class="action" href="' +
                      esc(info.f2) +
                      '" target="_blank" rel="noreferrer" style="display:flex;margin-top:6px;text-decoration:none;justify-content:center">Abrir foto 2</a></div>'
                    : "") +
                  "</div>"
                : '<p style="margin:0;opacity:.75;font-size:13px">No se adjuntaron fotos en esta solicitud.</p>') +
              "</div>" +
              // 3 VOUCHER
              '<div style="margin:0 0 12px;padding:12px;border-radius:12px;background:#052e16;border:1px solid #4ade8044">' +
              '<p style="margin:0 0 8px;font-size:11px;font-weight:800;color:#4ade80;text-transform:uppercase">3 · Voucher / comprobante</p>' +
              (vu
                ? '<a class="submit" href="' +
                  esc(vu) +
                  '" target="_blank" rel="noreferrer" style="display:flex;align-items:center;justify-content:center;text-decoration:none">Ver / bajar voucher</a>'
                : '<p style="margin:0;opacity:.75;font-size:13px">Sin archivo de voucher.</p>') +
              "</div>" +
              (info.notas
                ? '<p style="font-size:10px;opacity:.55;word-break:break-all;margin:0 0 12px">Ref: ' +
                  esc(info.notas.slice(0, 180)) +
                  "</p>"
                : "") +
              '<button type="button" class="action" data-delete-pago="' +
              esc(id) +
              '" data-pago-codigo="' +
              esc(code) +
              '" data-pago-url="' +
              esc(vu) +
              '" style="width:100%;border-color:#f87171;color:#fecaca">Borrar esta petición</button>' +
              "</article>";
          } else if (pays.length) {
            // LISTA tipo botones
            paysHtml =
              '<p style="font-size:12px;opacity:.85;margin:0 0 8px">Toca una petición para ver mensaje, fotos y voucher.</p>' +
              pays
                .map((p, pIdx) => {
                  const id = String(p.id || p.id_pago || p.pago_id || ("idx-" + pIdx));
                  const stRaw = String(p.estado_pago || p.estado || "PENDIENTE");
                  const stU = stRaw.toUpperCase();
                  let tipoLabel = "Petición";
                  if (stU.includes("VIDEO")) tipoLabel = "Video creativo";
                  else if (stU.includes("IA") || stU.includes("CHAT")) tipoLabel = "Chat IA";
                  else if (stU.includes("CARRITO")) tipoLabel = "Carrito";
                  else if (stU.includes("PRODUCTO")) tipoLabel = "Productos extra";
                  else if (stU.includes("REGISTRO") || stU.includes("PLAN")) tipoLabel = "Registro / plan";
                  const isPend = stU.includes("PEND") || stU.includes("REVISION");
                  const isOk = stU.includes("APROB") || stU.includes("ACTIVO") || stU.includes("OK");
                  const isRej = stU.includes("RECHAZ") || stU.includes("REJECT");
                  const badge = isPend ? "🟡 Pendiente" : isOk ? "🟢 Aprobado" : isRej ? "🔴 Rechazado" : stRaw;
                  const info = parsePagoNotas(p);
                  const preview = info.msg
                    ? info.msg.slice(0, 48) + (info.msg.length > 48 ? "…" : "")
                    : info.f1
                      ? "Incluye foto de referencia"
                      : (p.url_comprobante ? "Voucher adjunto" : "Sin mensaje · solo voucher");
                  const fecha = p.created_at || p.fecha_envio || "";
                  return (
                    '<button type="button" class="admin-client-row" data-admin-pago="' +
                    esc(id) +
                    '" style="width:100%;text-align:left;margin-bottom:8px;border-color:' +
                    (isPend ? "#fbbf24" : "#ffffff22") +
                    '">' +
                    '<span class="acr-name">' +
                    esc(tipoLabel + " · " + badge) +
                    "</span>" +
                    '<span class="acr-meta">' +
                    esc(preview) +
                    "</span>" +
                    '<span class="acr-code">' +
                    esc(String(fecha).slice(0, 19)) +
                    "</span>" +
                    "</button>"
                  );
                })
                .join("");
          }

                    let bizSw = "";
          if (isBiz) {
            bizSw =
              '<div class="admin-switch"><div><b>Carrito</b><small>Productos en el perfil</small></div><label class="switch"><input type="checkbox" data-sw-extra="' +
              esc(code) +
              '" data-extra-type="CARRITO" ' +
              (cartOn ? "checked" : "") +
              '><span></span></label></div>' +
              '<div class="admin-switch"><div><b>Carta diaria</b><small>Menu del dia</small></div><label class="switch"><input type="checkbox" data-sw-extra="' +
              esc(code) +
              '" data-extra-type="CARTA_DIARIA" ' +
              (cartaOn ? "checked" : "") +
              '><span></span></label></div>';
          }

          detailHtml =
            '<div class="admin-detail">' +
            '<button type="button" class="action" data-admin-back style="margin-bottom:10px">← Lista de usuarios</button>' +
            '<b style="font-size:16px">' +
            esc(name) +
            "</b>" +
            '<p style="font-size:12px;opacity:.85;margin:4px 0 8px">' +
            esc(code) +
            " · " +
            esc(selected.usuario || "") +
            " · " +
            esc(selected.tipo_perfil || "") +
            "</p>" +
            (() => {
              const d = typeof daysLeft === "function" ? daysLeft(selected) : null;
              if (d == null) return '<p style="font-size:12px;opacity:.7;margin:0 0 10px">Sin fecha de fin registrada</p>';
              const color = d < 0 || d <= 3 ? "#ef4444" : d <= 30 ? "#fbbf24" : "#4ade80";
              const txt = d < 0
                ? ("Vencido hace " + Math.abs(d) + " días")
                : ("Quedan <b>" + d + "</b> días" + (selected.fecha_fin ? " (hasta " + new Date(selected.fecha_fin).toLocaleDateString() + ")" : ""));
              return '<p style="margin:0 0 12px;padding:10px 12px;border-radius:12px;background:#0b1220;border:1px solid ' + color + "55;color:" + color + ';font-weight:800;font-size:14px">⏱ ' + txt + "</p>";
            })() +
            (url
              ? '<p class="link-copy" style="font-size:11px;word-break:break-all">' +
                esc(url) +
                "</p>"
              : "") +
            '<div class="grid2" style="margin:10px 0">' +
            (url
              ? '<a class="action" href="' + esc(url) + '" target="_blank" rel="noreferrer" style="text-align:center;text-decoration:none;display:flex;align-items:center;justify-content:center">Abrir página</a>'
              : '<span></span>') +
            '<button type="button" class="action" data-admin-copy-link="' +
            esc(url || publicProfileUrl(code)) +
            '">Copiar enlace</button></div>' +
            '<div class="grid2" style="margin-bottom:10px">' +
            '<button type="button" class="action" data-admin-qr="' +
            esc(code) +
            '">Descargar QR</button>' +
            '<button type="button" class="action" data-admin-delete-user="' +
            esc(code) +
            '" style="border-color:#f87171;color:#fecaca">Borrar cuenta</button></div>' +
            '<div class="admin-switch" style="margin-top:10px"><div><b>Cuenta activa</b><small>Perfil publico y QR</small></div><label class="switch"><input type="checkbox" data-sw-activate="' +
            esc(code) +
            '" ' +
            (selected.activo ? "checked" : "") +
            '><span></span></label></div>' +
            '<div class="admin-switch"><div><b>Chat IA</b><small>Pestana IA en login del cliente</small></div><label class="switch"><input type="checkbox" data-sw-extra="' +
            esc(code) +
            '" data-extra-type="IA" ' +
            (iaOn ? "checked" : "") +
            '><span></span></label></div>' +
            bizSw +
            '<h4 style="margin:14px 0 8px">Vouchers / peticiones (' +
            pays.length +
            ")</h4>" +
            (pays.length
              ? ""
              : '<p class="message" style="font-size:12px">Si el cliente subió IA o video creativo y no aparece, pide que vuelva a enviar o revisa la tabla pagos_comprobantes.</p>') +
            '<div class="card-list">' +
            paysHtml +
            "</div>" +
            '<form id="admin-video-form" class="form" style="margin-top:12px"><div class="field"><label>Video aprobado</label><input name="file" type="file" accept="video/*,.mp4,.webm,.mov"></div><input name="codigoCliente" type="hidden" value="' +
            esc(code) +
            '"><button class="submit">Subir video al cliente</button></form>' +
            '<div class="field" style="margin-top:12px"><label>Límite productos carrito (base 10 + extra)</label><input type="number" min="0" max="200" id="admin-limite-prod" value="' +
            esc(String(10 + Number(selected.productos_extra_limite || 0))) +
            '"><button type="button" class="action" data-admin-limite="' +
            esc(code) +
            '" style="margin-top:8px;width:100%">Guardar límite productos</button></div></div>';
        }

        
        // Si hay cliente seleccionado: SOLO su ficha (sin precios, registro gratis ni buscador)
        if (selected) {
          return `<aside class="overlay open"><section class="sheet sheet-account admin-client-sheet"><div class="sheet-head"><div><span class="eyebrow">ADMINISTRACIÓN</span><h3>Cliente</h3></div><button class="close" data-close>×</button></div>
            <div id="admin-detail-box">${detailHtml}</div>
          </section></aside>`;
        }
        return `<aside class="overlay open"><section class="sheet sheet-account"><div class="sheet-head"><div><span class="eyebrow">ADMINISTRACIÓN</span><h3>Clientes</h3></div><button class="close" data-close>×</button></div>
          ${tabs}
          <div class="admin-switch"><div><b>Registro gratis</b><small>Sin Yape; activa al registrarse</small></div>
            <label class="switch"><input type="checkbox" id="switch-registro-gratis" ${gratis ? "checked" : ""}><span></span></label>
          </div>
          <p style="font-size:12px;margin:8px 0">Lista de clientes — toca uno para gestionar</p>
          <div class="field" style="margin-bottom:10px">
            <input type="search" id="admin-client-search" placeholder="Buscar por nombre, usuario o código…" value="${esc(state.adminSearch||"")}" style="width:100%">
          </div>
          <div class="admin-client-list">${clientCards}</div>
        </section></aside>`;
      }
      function render() {
        const p = current();
        if (!p) {
          app.innerHTML =
            '<div class="empty">No hay perfiles para mostrar.</div>';
          return;
        }
        const c = colors(p),
          f = format(p),
          pos = menuClass(p),
          questions = qFor(p).length,
          products = productsFor(p).length,
          gallery = linksFor(p).length,
          experiences = expFor(p).length,
          isCV = (p.tipo_perfil || "").toUpperCase() === "CV";
        pocket.style.setProperty("--main", c.main);
        pocket.style.setProperty("--second", c.second);
        let styleExtra = {};
        try {
          if (String(p.estilo_marco || "").startsWith("{")) styleExtra = JSON.parse(p.estilo_marco);
        } catch (_) {}
        pocket.style.setProperty("--text", p.color_texto || c.text || "#f8fafc");
        pocket.style.setProperty("--text2", styleExtra.letra2 || c.second || "#e2e8f0");
        pocket.style.setProperty("--btn-sel", styleExtra.btnSel || p.color_botones || c.main);
        pocket.style.setProperty("--menu-sel", styleExtra.menuSel || "#041018");
        pocket.style.setProperty("--menu-no", styleExtra.menuNo || "#f8fafc");
        if (styleExtra.font || p.tipografia) pocket.style.setProperty("--font", styleExtra.font || p.tipografia);
        pocket.style.setProperty("--second", c.second);
        pocket.style.setProperty("--bg", c.bg);
        pocket.style.setProperty("--text", c.text);
        // Fondo de video persistente (no se destruye al cambiar de perfil → evita cuelgues)
        setBackgroundVideo(video(p), p.urlfoto || p.foto || "");
        app.innerHTML = `${!state.panel ? socialIcons(p, styleExtra, true) : ""}<header class="head"><div class="brand"><h1>WebPocket</h1><small>${esc(f.nombre || "FORMATO")}</small><div class="status-row"><span class="status ${state.serviceOk ? "ok" : ""}">${state.serviceOk ? "BD ONLINE" : "BD OFFLINE"}</span><span class="status ${state.serviceIA ? "ok" : ""}">${state.serviceIA ? "IA LISTA" : "IA PENDIENTE"}</span></div></div><span class="counter">${String(state.index + 1).padStart(2, "0")}/${String(state.profiles.length).padStart(2, "0")}</span></header><nav class="menu ${pos}"><button class="active" data-panel="none">PERFIL</button>${p.chat ? '<button type="button" data-panel="chat">PREGUNTAR</button>' : ""}${questions ? '<button type="button" data-panel="questions">PREGUNTAS</button>' : ""}${experiences ? '<button type="button" data-panel="experience">EXPERIENCIA</button>' : ""}${(isCV && (p.telefono || p.celular)) || (!isCV && (p.telefono || p.direccion)) ? '<button type="button" data-panel="info">INFORMACIÓN</button>' : ""}${!isCV && (p.direccion || p.maps || p.map_lat || (styleExtra && (styleExtra.map_lat || styleExtra.maps))) ? '<button type="button" data-panel="maps">UBICACIÓN</button>' : ""}${products ? '<button type="button" data-panel="products">PRODUCTOS</button>' : ""}${gallery ? '<button type="button" data-panel="gallery">VIDEOS</button>' : ""}</nav><section class="content ${pos === "side" ? "shifted" : pos === "side-right" ? "shifted-right" : ""}"><span class="eyebrow">${esc(p.categoria || p.giro || p.tipo_perfil)} · PERFIL DE MUESTRA</span><h2 style="font-family:var(--font,inherit);color:var(--text,#fff)">${esc(title(p))}</h2><p class="role">${esc(p.tipo_perfil || p.categoria || "WebPocket")}</p><p class="desc">${esc(description(p))}</p>${!isCV && p.direccion ? `<p class="location">⌖ ${esc(p.direccion)}</p>` : ""}<p class="format-caption">${esc(f.descripcion || f.posicion_navegacion || "FORMATO DINÁMICO")}</p></section>${(() => {
          const n = Number(p.numero_perfil || state.index + 1);
          // layouts distintos por ejemplo
          if (isCV) {
            if (n === 1) {
              return `<div class="actions layout-1g2p"><button type="button" class="action primary" data-panel="experience" data-demo-tip="experiencia">Ver experiencia</button><div class="actions-row"><button type="button" class="action" data-panel="questions" data-demo-tip="preguntas">Preguntas</button><button type="button" class="action" data-panel="info" data-demo-tip="info">Información</button></div></div><div class="profile-tools"><button type="button" data-share-cv data-demo-tip="share_cv">Compartir CV</button><button type="button" data-download-cv data-demo-tip="download_cv">Bajar CV</button></div>`;
            }
            if (n === 2) {
              return `<div class="actions layout-3g"><button type="button" class="action primary" data-panel="questions" data-demo-tip="preguntas">Preguntas frecuentes</button><button type="button" class="action primary" data-panel="experience" data-demo-tip="experiencia">Experiencia</button><button type="button" class="action primary" data-panel="chat" data-demo-tip="ia">Preguntar (IA)</button></div><div class="profile-tools"><button type="button" data-share-cv data-demo-tip="share_cv">Compartir CV</button><button type="button" data-download-cv data-demo-tip="download_cv">Bajar CV</button></div>`;
            }
            if (n === 3) {
              return `<div class="actions single"><button type="button" class="action primary" data-panel="chat" data-demo-tip="ia">Consultar con IA</button></div><div class="actions-row" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><button type="button" class="action" data-panel="experience" data-demo-tip="experiencia">Experiencia</button><button type="button" class="action" data-panel="questions" data-demo-tip="preguntas">Preguntas</button></div><div class="profile-tools"><button type="button" data-share-cv data-demo-tip="share_cv">Compartir CV</button><button type="button" data-download-cv data-demo-tip="download_cv">Bajar CV</button></div>`;
            }
            return `<div class="actions layout-2g"><button type="button" class="action primary" data-panel="experience" data-demo-tip="experiencia">Ver experiencia</button><button type="button" class="action primary" data-panel="questions" data-demo-tip="preguntas">Preguntas</button></div><div class="profile-tools"><button type="button" data-share-cv data-demo-tip="share_cv">Compartir CV</button><button type="button" data-download-cv data-demo-tip="download_cv">Bajar CV</button></div>`;
          }
          // NEGOCIO 5-8: carritos distintos + botones distintos
          if (n === 5) {
            return `<div class="actions layout-1g2p"><button type="button" class="action primary" data-panel="products" data-demo-tip="carrito">Ver carrito (Swipe)</button><div class="actions-row"><button type="button" class="action" data-panel="questions" data-demo-tip="preguntas">Preguntas</button><button type="button" class="action" data-panel="gallery" data-demo-tip="videos">Videos</button></div></div>`;
          }
          if (n === 6) {
            return `<div class="actions layout-3g"><button type="button" class="action primary" data-panel="products" data-demo-tip="carrito">Pedir (Market)</button><button type="button" class="action primary" data-panel="chat" data-demo-tip="ia">IA del negocio</button><button type="button" class="action primary" data-panel="questions" data-demo-tip="preguntas">Preguntas</button></div>`;
          }
          if (n === 7) {
            return `<div class="actions single"><button type="button" class="action primary" data-panel="products" data-demo-tip="carrito">Ver lista de productos</button></div><div class="actions-row" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><button type="button" class="action" data-panel="info" data-demo-tip="info">Ubicación</button><button type="button" class="action" data-panel="gallery" data-demo-tip="videos">Videos</button></div>`;
          }
          return `<div class="actions layout-2g"><button type="button" class="action primary" data-panel="products" data-demo-tip="carrito">Catálogo (Grilla)</button><button type="button" class="action primary" data-panel="questions" data-demo-tip="preguntas">Preguntas</button></div><div class="profile-tools"><button type="button" data-panel="chat" data-demo-tip="ia">Asistente IA</button><button type="button" data-panel="gallery" data-demo-tip="videos">Videos</button></div>`;
        })()}<div class="footer"><div class="dots">${state.profiles.map((_, i) => `<button class="dot ${i === state.index ? "active" : ""}" data-profile="${i}" aria-label="Perfil ${i + 1}"></button>`).join("")}</div><span class="foot-note">WEBPOCKET · LA PÁGINA WEB DE BOLSILLO</span></div>${!state.panel ? `<button type="button" class="next-fab" data-next title="Siguiente perfil">Siguiente perfil</button>` : ""}<div class="always-actions"><button class="register" data-panel="register">Registrar</button><button class="login" data-panel="login">Ingresar</button></div>${renderPanel(p)}${state.zoomImg ? `<div class="zoom-layer" id="zoom-layer"><button type="button" data-close-zoom>×</button><img src="${esc(state.zoomImg)}" alt="Producto"></div>` : ""}`;
        bind();
      }
      
      // Navegación flechas del submenú carrito (delegación global)
      if (!window._wpCartTabsNavBound) {
        window._wpCartTabsNavBound = true;
        document.addEventListener(
          "click",
          (ev) => {
            const btn = ev.target && ev.target.closest && ev.target.closest("[data-cart-tabs-dir]");
            if (!btn) return;
            ev.preventDefault();
            ev.stopPropagation();
            const bar = document.getElementById("cart-subtabs");
            if (!bar) return;
            const dir = Number(btn.getAttribute("data-cart-tabs-dir") || 1);
            bar.scrollBy({ left: dir * 120, behavior: "smooth" });
          },
          true,
        );
        document.addEventListener(
          "click",
          (e) => {
            const btn = e.target.closest && e.target.closest("[data-fin-tabs-dir]");
            if (!btn) return;
            const bar = document.getElementById("fin-subtabs");
            if (!bar) return;
            const dir = Number(btn.getAttribute("data-fin-tabs-dir") || 1);
            bar.scrollBy({ left: dir * 120, behavior: "smooth" });
          },
          true,
        );
      }

      
      // Guardar configuración carrito (siempre, no solo en pestaña productos)
      
      if (!window._wpFinBtnsBound) {
        window._wpFinBtnsBound = true;
        document.addEventListener(
          "click",
          (e) => {
            const btn = e.target.closest && e.target.closest("[data-fin-action], #btn-refresh-finanzas, #btn-reset-finanzas");
            if (!btn) return;
            const act =
              btn.getAttribute("data-fin-action") ||
              (btn.id === "btn-reset-finanzas" ? "reset" : btn.id === "btn-refresh-finanzas" ? "refresh" : "");
            if (!act) return;
            e.preventDefault();
            e.stopPropagation();
            if (act === "reset") {
              void (async () => {
                try {
                  const ok =
                    typeof appConfirm === "function"
                      ? await appConfirm(
                          "ADVERTENCIA: Se borrarán TODOS los datos de finanzas e historial de esta cuenta. No se podrán recuperar. ¿Reiniciar?",
                        )
                      : confirm("¿Reiniciar finanzas? No se puede recuperar.");
                  if (!ok) return;
                  const ok2 =
                    typeof appConfirm === "function"
                      ? await appConfirm("Última confirmación: acción irreversible. ¿Continuar?")
                      : confirm("¿Seguro?");
                  if (!ok2) return;
                  await send({ action: "finanzas_reset" });
                  if (typeof appAlert === "function")
                    void appAlert("Finanzas reiniciadas. Totales en cero.");
                  state._finTick = Date.now();
                  render();
                } catch (err) {
                  if (typeof appAlert === "function") void appAlert(err.message || String(err));
                }
              })();
              return;
            }
            if (act === "refresh") {
              void (async () => {
                try {
                  const r = await send({ action: "historial_list" });
                  if (typeof renderFinanzas === "function")
                    renderFinanzas(r.historial || r.pedidos || []);
                  else {
                    state._finTick = Date.now();
                    render();
                  }
                } catch (err) {
                  if (typeof appAlert === "function") void appAlert(err.message || String(err));
                  else state._finTick = Date.now(), render();
                }
              })();
            }
          },
          true,
        );
      }

      
      


      function bind() {
        if (!app._menuDragBound) {
          app._menuDragBound = true;
          let drag = null;
          app.addEventListener("pointerdown", (ev) => { const el=ev.target.closest("[data-menu-drag]"); if(!el)return; drag={el,stage:el.closest("[data-menu-stage]")}; el.setPointerCapture?.(ev.pointerId); ev.preventDefault(); });
          app.addEventListener("pointermove", (ev) => { if(!drag)return; const r=drag.stage.getBoundingClientRect(); const x=Math.max(5,Math.min(95,(ev.clientX-r.left)/r.width*100)); const y=Math.max(5,Math.min(95,(ev.clientY-r.top)/r.height*100)); drag.el.style.left=x+"%";drag.el.style.top=y+"%";const form=drag.el.closest("form");if(form){form.elements.namedItem("menu_pos_x").value=String(x);form.elements.namedItem("menu_pos_y").value=String(y);form.elements.namedItem("menu_pos_enabled").value="1";} });
          app.addEventListener("pointerup", () => { drag=null; });
        }
        app.querySelectorAll('input[type="number"][step="0.01"]').forEach((input) => {
          input.inputMode = "decimal";
          const wrap=input.closest(".field")||input.parentElement;
          if(wrap&&getComputedStyle(wrap).position==="static")wrap.style.position="relative";
          let preview=wrap.querySelector("[data-money-preview]");
          if(!preview){preview=document.createElement("small");preview.dataset.moneyPreview="";preview.style.cssText="display:block;opacity:.9;margin-top:4px;color:#facc15";input.insertAdjacentElement("afterend",preview);}
          let prefix=wrap.querySelector("[data-money-prefix]");
          if(!prefix){prefix=document.createElement("span");prefix.dataset.moneyPrefix="";prefix.style.cssText="position:absolute;right:12px;z-index:1;transform:translateY(-50%);font-weight:900;color:#facc15;pointer-events:none";input.insertAdjacentElement("afterend",prefix);input.style.paddingRight="58px";input.style.textAlign="right";}
          const update=()=>{const form=input.closest("form"),currencySelect=form?.querySelector('select[name="moneda"],select[data-prod-moneda]'),currency=currencySelect?.value||"PEN";prefix.style.top=`${input.offsetTop+input.offsetHeight/2}px`;prefix.textContent=currency==="USD"?"$":currency==="EUR"?"€":"S/.";preview.textContent=input.value?`Importe: ${panelMoney(currency,input.value)}`:"Escribe solo el importe; se guarda con dos decimales.";};
          input.addEventListener("input",update);input.closest("form")?.querySelector('select[name="moneda"],select[data-prod-moneda]')?.addEventListener("change",update);update();
        });
        bindPassToggles(app);
        app.querySelectorAll("[data-panel]").forEach((el) =>
          el.addEventListener("click", async () => {
            const tip = el.getAttribute("data-demo-tip") || el.dataset.panel;
            const tips = {
              experiencia: "EXPERIENCIA\n\nMuestra tu trayectoria laboral con título y detalle. En tu cuenta real puedes agregar hasta 5 experiencias y personalizar colores, tamaño y glow.",
              preguntas: "PREGUNTAS FRECUENTES\n\nPreguntas y respuestas preconfiguradas. El visitante toca cada pregunta y ve la respuesta. Tú las editas en tu login (pestaña Preguntas).",
              ia: "CHAT IA\n\nAsistente con el prompt y conocimiento que TÚ configures. Responde corto o detallado según la personalidad (profesional, alegre, vendedor…). Solo usa lo que guardaste; si no sabe, lo dice.",
              carrito: "CARRITO DE COMPRAS\n\nEl visitante elige productos, cantidad y envía el pedido por WhatsApp. Hay varios diseños: Swipe, Lista Pro, Grilla, Market, Vitrina y Hero. Lo configuras en tu login → Carrito.",
              info: "INFORMACIÓN / CONTACTO\n\nTeléfono con enlace a WhatsApp y llamar, más dirección del negocio. En CV no se muestra DNI en público.",
              videos: "VIDEOS\n\nEnlaces de video (YouTube u otros). Puedes agregar varios y se muestran en galería dentro de la app.",
              share_cv: "COMPARTIR CV\n\nComparte el enlace de tu WebPocket para que vean tu perfil público.",
              download_cv: "BAJAR CV\n\nDescarga el archivo de currículum que subiste a tu cuenta (PDF u otro).",
              chat: "CHAT IA\n\nConversación con tu asistente personalizado según prompt y conocimiento.",
              products: "CARRITO\n\nCatálogo de productos con pedido por WhatsApp.",
              questions: "PREGUNTAS\n\nRespuestas listas para el visitante.",
              experience: "EXPERIENCIA\n\nTu historial laboral o profesional.",
              gallery: "VIDEOS\n\nGalería de videos del perfil.",
              register: "REGISTRO\n\nCrea tu propia cuenta WebPocket (CV o negocio).",
              login: "INGRESAR\n\nEntra a tu panel para editar perfil, colores, carrito, IA y más.",
            };
            const msg = tips[tip] || tips[el.dataset.panel];
            if (msg && !["register", "login"].includes(el.dataset.panel)) {
              await appAlert(msg);
            }
            state.panel = el.dataset.panel === "none" ? null : el.dataset.panel;
            render();
          }),
        );
        app.querySelector("[data-close]")?.addEventListener("click", () => {
          state.panel = null;
          render();
        });
        /* navegación de perfiles: solo delegación global (evita doble render y cuelgues) */
        
        app.querySelectorAll("[data-faq-toggle]").forEach((btn) =>
          btn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const item = btn.closest(".faq-item");
            if (!item) return;
            const wasOpen = item.classList.contains("open");
            app.querySelectorAll(".faq-item").forEach((x) => {
              x.classList.remove("open");
              const sp = x.querySelector("[data-faq-toggle] span");
              if (sp) sp.textContent = "+";
            });
            if (!wasOpen) {
              item.classList.add("open");
              const sp = btn.querySelector("span");
              if (sp) sp.textContent = "−";
            }
          }),
        );
        app.querySelectorAll("[data-exp-toggle]").forEach((btn) =>
          btn.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const item = btn.closest(".exp-item");
            if (!item) return;
            const wasOpen = item.classList.contains("open");
            app.querySelectorAll(".exp-item").forEach((x) => {
              x.classList.remove("open");
              const sp = x.querySelector("[data-exp-toggle] span");
              if (sp) sp.textContent = "+";
            });
            if (!wasOpen) {
              item.classList.add("open");
              const sp = btn.querySelector("span");
              if (sp) sp.textContent = "−";
            }
          }),
        );
        // sonido demo
        let soundOn = false;
        app.querySelector("[data-copy-coords]")?.addEventListener("click", async () => {
          const t = document.getElementById("map-coords-text")?.textContent?.trim() || "";
          if (!t) return appAlert("No hay coordenadas");
          try {
            await navigator.clipboard.writeText(t);
            await appAlert("Coordenadas copiadas: " + t);
          } catch {
            await appAlert(t);
          }
        });
        app.querySelectorAll("[data-demo-social]").forEach((btn) => {
          btn.onclick = async (e) => {
            e.preventDefault();
            e.stopPropagation();
            await appAlert("Aquí van tus redes sociales. Configúralas en Aspecto → Redes sociales cuando ingreses a tu cuenta.");
          };
        });

        app.querySelector("[data-toggle-sound]")?.addEventListener("click", () => {
          soundOn = !soundOn;
          const v = pocket.querySelector("video");
          const btn = app.querySelector("[data-toggle-sound]");
          if (v) {
            v.muted = !soundOn;
            if (soundOn) v.play().catch(() => {});
          }
          if (btn) btn.textContent = soundOn ? "🔊" : "🔇";
        });
        /* ubicación abre panel maps in-app */
        app.querySelector("[data-share-cv]")?.addEventListener("click", async () => {
          const p = current();
          const url = `${location.origin}${location.pathname}?demo=${p?.numero_perfil || state.index + 1}`;
          const textShare = `${title(p)} · ${p?.categoria || "CV"} — WebPocket\n${url}`;
          try {
            if (navigator.share)
              await navigator.share({ title: title(p), text: textShare, url });
            else {
              await navigator.clipboard.writeText(textShare);
              void appAlert("Enlace del CV copiado al portapapeles.");
            }
          } catch {
            try {
              await navigator.clipboard.writeText(url);
              void appAlert("Enlace copiado.");
            } catch {
              prompt("Copia este enlace:", url);
            }
          }
        });
        app.querySelector("[data-download-cv]")?.addEventListener("click", () => {
          const p = current();
          if (!p) return;
          const ex = expFor(p)
            .map(
              (e, i) =>
                `${i + 1}. ${e.cargo || ""}${e.empresa ? " · " + e.empresa : ""}${e.periodo ? " (" + e.periodo + ")" : ""}\n   ${e.detalle || ""}`,
            )
            .join("\n");
          const qs = qFor(p)
            .map(
              (q) =>
                `• ${q.pregunta || q[0]}\n  ${q.respuesta || q[1] || ""}`,
            )
            .join("\n");
          const body = [
            title(p),
            p.categoria || "",
            p.direccion || "",
            "",
            description(p),
            "",
            "EXPERIENCIA",
            ex || "—",
            "",
            "PREGUNTAS",
            qs || "—",
            "",
            "Generado con WebPocket",
          ].join("\n");
          const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = `${(title(p) || "cv").replace(/\s+/g, "_")}_WebPocket.txt`;
          a.click();
          URL.revokeObjectURL(a.href);
        });
        app.querySelectorAll("[data-qty]").forEach((el) =>
          el.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const id = el.getAttribute("data-id") || el.dataset.id;
            if (!id) return;
            state.cart = state.cart || {};
            state.cart[id] = Math.max(
              0,
              (state.cart[id] || 0) + (el.dataset.qty === "+" ? 1 : -1),
            );
            if (state.cart[id] === 0) delete state.cart[id];
            render();
          }),
        );
        app.querySelectorAll("[data-zoom-src]").forEach((img) => {
          img.style.cursor = "zoom-in";
          img.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const src = img.getAttribute("data-zoom-src") || img.src;
            if (!src) return;
            state.zoomImg = src;
            render();
          });
        });
        app.querySelector("[data-close-zoom]")?.addEventListener("click", (ev) => {
          ev.preventDefault();
          state.zoomImg = null;
          render();
        });
        app.querySelector("#zoom-layer")?.addEventListener("click", (ev) => {
          if (ev.target.id === "zoom-layer") {
            state.zoomImg = null;
            render();
          }
        });
        app.querySelector("[data-order]")?.addEventListener("click", () => {
          const p = current();
          const tel = (typeof phoneOf === "function" ? phoneOf(p) : String(p?.telefono || "").replace(/\D/g, ""));
          const entries = Object.entries(state.cart || {}).filter(([, qty]) => qty > 0);
          if (!entries.length) return void appAlert("Primero elige al menos un producto.");
          if (!tel) return void appAlert("Este negocio no tiene WhatsApp configurado. Debe poner su teléfono en Información.");
          const lines = entries.map(([name, qty]) => {
            const prod = (productsFor(p) || []).find((x) => (x.descripcion || "") === name);
            const precio = Number(prod?.precio || 0);
            const mon = prod?.moneda === "USD" ? "$" : prod?.moneda === "EUR" ? "€" : "S/.";
            return `• ${name} × ${qty} (${mon} ${precio.toFixed(2)})`;
          });
          const text = encodeURIComponent(`Hola, quiero este pedido:\n${lines.join("\n")}`);
          window.open(`https://wa.me/${tel.startsWith("51") ? tel : "51" + tel}?text=${text}`, "_blank");
        });
        const chat = app.querySelector("#chat-form");
        if (chat)
          chat.addEventListener("submit", async (e) => {
            e.preventDefault();
            const input = chat.elements.question,
              question = input.value.trim();
            if (!question) return;
            const log = app.querySelector("#chat-log");
            log.insertAdjacentHTML(
              "beforeend",
              `<div class="bubble user">${esc(question)}</div>`,
            );
            input.value = "";
            const wait = document.createElement("div");
            wait.className = "bubble";
            wait.innerHTML =
              '<span class="wait-inline"><span class="wait-dot"></span> Pensando…</span>';
            log.appendChild(wait);
            log.scrollTop = log.scrollHeight;
            try {
              let answer = doctorLocalAnswer(question);
              if (ready() && state.serviceIA) {
                try {
                  const result = await edge({
                    action: "chat",
                    question,
                    prompt:
                      "Eres el asistente del Dr. Mateo Valdivia. Saluda de forma amable si es el primer mensaje. Da respuestas CORTAS (máximo 3-4 frases) sobre orientación médica general, prevención y hábitos. Nunca diagnostiques ni recetes. Si hay urgencia, indica acudir a un centro de salud. Habla en español claro.",
                  });
                  if (result.answer) answer = result.answer;
                } catch {
                  /* usa respuesta local */
                }
              }
              wait.remove();
              log.insertAdjacentHTML(
                "beforeend",
                `<div class="bubble">${esc(answer)}</div>`,
              );
            } catch (error) {
              wait.remove();
              log.insertAdjacentHTML(
                "beforeend",
                `<div class="bubble">${esc(error.message)}</div>`,
              );
            }
            log.scrollTop = log.scrollHeight;
          });
        /* --- extension: account / admin / register --- */
        const notice = (id, value, kind = "") => {
          const node = app.querySelector(id);
          if (node) {
            node.className = `message ${kind}`;
            node.textContent = value;
          }
        };
        // FAB scroll top + format sub (delegation)
      if (!app._scrollTopBound) {
        app._scrollTopBound = true;
        app.addEventListener("click", (ev) => {
          const fab = ev.target.closest("[data-scroll-top]");
          if (fab) {
            const sheet = app.querySelector(".sheet-account");
            if (sheet) sheet.scrollTo({ top: 0, behavior: "smooth" });
          }
        });
        app.addEventListener("scroll", (ev) => {
          const sheet = ev.target.closest?.(".sheet-account") || (ev.target.classList?.contains("sheet-account") ? ev.target : null);
          if (!sheet) return;
          const fab = sheet.querySelector("[data-scroll-top]");
          if (fab) fab.classList.toggle("show", sheet.scrollTop > 120);
        }, true);
      }

      // ADMIN_DELETE_DELEGATION — un solo listener, no se pierde al re-render
      if (!app._adminDeleteBound) {
        app._adminDeleteBound = true;
        app.addEventListener("click", async (ev) => {
          const btn = ev.target.closest("[data-admin-delete-user]");
          if (!btn || !app.contains(btn)) return;
          ev.preventDefault();
          ev.stopPropagation();
          const code = btn.getAttribute("data-admin-delete-user");
          if (!code) {
            await appAlert("Sin código de cliente");
            return;
          }
          const ok = await appConfirm(
            "¿Borrar DEFINITIVAMENTE la cuenta " + code + "?\nSe eliminarán datos, vouchers, productos y archivos.",
          );
          if (!ok) return;
          try {
            showLoader("Borrando cuenta…");
            const edgeUrl = (window.WEBPOCKET_API || "").trim();
            // usa send si existe en el closure más abajo; aquí llamamos edge directo
            const body = {
              action: "admin_delete_client",
              codigoCliente: code,
              codigo_cliente: code,
              role: "admin",
              session: state.auth?.session || state.auth?.token || "",
              token: state.auth?.token || state.auth?.session || "",
            };
            const res = await fetch(EDGE_FUNCTION_URL, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.error) throw new Error(data.error || "Error al borrar");
            state.adminSelected = null;
            // refrescar lista
            try {
              const r2 = await fetch(EDGE_FUNCTION_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "admin_get",
                  role: "admin",
                  session: body.session,
                  token: body.token,
                }),
              });
              const d2 = await r2.json();
              if (d2 && !d2.error) state.account = d2;
            } catch (_) {}
            hideLoader();
            await appAlert("Cuenta eliminada correctamente");
            render();
          } catch (err) {
            hideLoader();
            await appAlert(err.message || "No se pudo borrar la cuenta");
          }
        });
      }

      const send = async (data) =>
          edge({
            ...data,
            session: state.auth?.session || state.auth?.token,
            token: state.auth?.token || state.auth?.session,
            role: state.auth?.role,
            codigo_cliente:
              data.codigo_cliente ||
              data.codigoCliente ||
              state.auth?.codigo_cliente ||
              state.auth?.client?.codigo_cliente ||
              state.account?.client?.codigo_cliente ||
              "",
            codigoCliente:
              data.codigoCliente ||
              data.codigo_cliente ||
              state.auth?.codigo_cliente ||
              state.auth?.client?.codigo_cliente ||
              state.account?.client?.codigo_cliente ||
              "",
          });
      window.send = send;
      window.edge = typeof edge !== "undefined" ? edge : window.edge;
      if (typeof appAlert === "function") window.appAlert = appAlert;
        
      const compressImageDataUrl = (dataUrl, maxW = 800, quality = 0.72) =>
        new Promise((resolve) => {
          try {
            const img = new Image();
            img.onload = () => {
              const scale = Math.min(1, maxW / (img.width || maxW));
              const w = Math.max(1, Math.round((img.width || maxW) * scale));
              const h = Math.max(1, Math.round((img.height || maxW) * scale));
              const c = document.createElement("canvas");
              c.width = w;
              c.height = h;
              const ctx = c.getContext("2d");
              ctx.drawImage(img, 0, 0, w, h);
              resolve(c.toDataURL("image/jpeg", quality));
            };
            img.onerror = () => resolve(dataUrl);
            img.src = dataUrl;
          } catch (_) {
            resolve(dataUrl);
          }
        });
const readDataUrl = (file) =>
          new Promise((resolve, reject) => {
            if (!file) return reject(new Error(state.registroGratis ? "OK" : "Adjunta el comprobante Yape."));
            if (file.size > 15 * 1024 * 1024)
              return reject(new Error("El archivo supera 15 MB."));
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () =>
              reject(new Error("No se pudo leer el archivo."));
            reader.readAsDataURL(file);
          });
        const activeProfile = state.profiles?.[state.index],
          activeFormat = activeProfile ? format(activeProfile) : null,
          formatCaption = app.querySelector(".format-caption");
        if (formatCaption && activeFormat)
          formatCaption.textContent = state.serviceOk
            ? `FORMATO SUPABASE · ${activeFormat.nombre || "Sin nombre"} · ${activeFormat.posicion_navegacion || activeFormat.estilo_navegacion || "Distribución dinámica"}`
            : `FORMATO DE MUESTRA · ${activeFormat.nombre || "Respaldo local"} · ${activeFormat.posicion_navegacion || "Distribución dinámica"}`;
        const quick = app.querySelector("#quick-register-form");
        if (quick) {
          const updatePrice = () => {
            const type = quick.elements.tipoPerfil.value,
              months = Number(quick.elements.periodoMeses.value),
              plan = state.plans.find(
                (p) =>
                  String(p.tipo_perfil).toUpperCase() === type &&
                  Number(p.duracion_meses) === months,
              ),
              base = months * 30,
              total = base + (quick.elements.ia.checked ? months * 10 : 0);
            app.querySelector("#quick-total").textContent =
              `S/. ${total.toFixed(2)}`;
            app.querySelector("#quick-detail").textContent =
              `${type === "CV" ? "CV personal" : "Perfil de negocio"} por ${months} meses${quick.elements.ia.checked ? " con Chat IA" : ""}. Yape: 967 188 120.`;
          };
          quick.elements.tipoPerfil.addEventListener("change", updatePrice);
          quick.elements.periodoMeses.addEventListener("change", updatePrice);
          quick.elements.ia.addEventListener("change", updatePrice);
          updatePrice();
          quick.addEventListener("submit", async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              fd = new FormData(form);
            const usuario = String(fd.get("usuario") || "").trim();
            const clave = String(fd.get("clave") || "");
            if (!usuario || !clave) {
              notice("#quick-register-message", "Usuario y clave son obligatorios.", "error");
              await appAlert("Usuario y clave son obligatorios.");
              return;
            }
            if (clave.length < 4) {
              notice("#quick-register-message", "La clave debe tener al menos 4 caracteres.", "error");
              await appAlert("La clave debe tener al menos 4 caracteres.");
              return;
            }
            try {
              showLoader("Registrando solicitud…");
              let receiptUrl = null;
              const file = fd.get("receipt");
              if (!state.registroGratis) {
                notice("#quick-register-message", "Subiendo comprobante…");
                if (!file || !file.size) throw new Error("Adjunta el comprobante Yape.");
                const uploaded = await edge({
                  action: "upload_receipt",
                  fileData: await compressImageDataUrl(await readDataUrl(file), 900, 0.72),
                  fileName: file.name,
                });
                receiptUrl = uploaded.url || uploaded.file;
              } else {
                notice("#quick-register-message", "Creando cuenta gratis…");
              }
              const result = await edge({
                action: "register",
                registration: {
                  usuario: fd.get("usuario"),
                  clave: fd.get("clave"),
                  tipoPerfil: fd.get("tipoPerfil"),
                  periodoMeses: Number(fd.get("periodoMeses")),
                  carrito: String(fd.get("tipoPerfil") || "").toUpperCase() === "NEGOCIO",
                  ia: fd.get("ia") === "on",
                  importe: Number(String(app.querySelector("#quick-total")?.textContent||"").replace(/[^0-9.]/g,"")) || 0,
                  comprobanteUrl: receiptUrl,
                  registroGratis: state.registroGratis,
                },
              });
              hideLoader();
              const userReg = String(fd.get("usuario") || "").trim();
              let msg = state.registroGratis
                ? `Cuenta creada (${result.codigo_cliente || ""}). Ahora inicia sesión.`
                : `Solicitud registrada (${result.codigo_cliente || ""}). Cuando el admin active tu cuenta podrás entrar.`;
              if (result.email_sent === false) {
                msg += "\n\n⚠️ No se pudo enviar el aviso al correo del admin (Resend). Revisa el secret 'resend' en Supabase y que dafon1981@gmail.com esté verificado en Resend.";
              }
              await appAlert(msg);
              state.panel = "login";
              state.prefillUsuario = userReg;
              render();
            } catch (error) {
              hideLoader();
              notice("#quick-register-message", error.message, "error");
            }
          });
        }
        
        app.querySelectorAll("#access-form input, #quick-register-form input").forEach((inp) => {
          inp.addEventListener("focus", () => {
            setTimeout(() => inp.scrollIntoView({ block: "center", behavior: "smooth" }), 300);
          });
        });

        app
          .querySelector("#access-form")
          ?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            try {
              showLoader("Verificando acceso…");
              const result = await edge({
                action: "login",
                usuario: fd.get("usuario"),
                clave: fd.get("clave"),
              });
              state.auth = result;
              if (result.client && result.client.codigo_cliente) {
                state.auth.codigo_cliente = result.client.codigo_cliente;
              }
              try {
                sessionStorage.setItem("wp_auth", JSON.stringify({
                  session: result.session || result.token || "",
                  token: result.token || result.session || "",
                  role: result.role || "client",
                  codigo_cliente:
                    result.codigo_cliente ||
                    result.codigo ||
                    (result.client && (result.client.codigo_cliente || result.client.codigo)) ||
                    "",
                  usuario: result.usuario || (result.client && result.client.usuario) || "",
                  client: result.client || null,
                }));
              // también en state.auth para requireClient
              state.auth.codigo_cliente =
                state.auth.codigo_cliente ||
                (result.client && result.client.codigo_cliente) ||
                "";
              } catch (_) {}
              state.account =
                result.role === "admin"
                  ? await send({ action: "admin_get", role: "admin" })
                  : await send({ action: "client_get" });
              if (state.account?.client) {
                const cl = state.account.client;
                if (String(cl.estilo_marco || "").startsWith("font|"))
                  cl.tipografia = String(cl.estilo_marco).slice(5);
              }
              if (result.role === "admin" && state.account?.registro_gratis != null)
                state.registroGratis = Boolean(state.account.registro_gratis);
              state.adminTab = "usuarios";
              state.accountTab = "qr";
              state.panel = "account";
              hideLoader();
              render();
              // Al iniciar sesión: si avisar_pedidos está en true en BD, preparar notificaciones
              try {
                if (result.role !== "admin") bootPedidoAlerts();
              } catch (_) {}
            } catch (error) {
              hideLoader();
              notice("#access-message", error.message || "No se pudo ingresar. Revisa usuario/clave o redespliega el Edge.", "error");
            }
          });
        
        /* Preguntas: modo predefinidas vs IA */
        const qaMode = app.querySelector("#qa-mode");
        const syncQaMode = () => {
          const mode = qaMode?.value || "PRECONFIGURADA";
          app.querySelector("#qa-predef")?.classList.toggle("hidden", mode === "IA");
          app.querySelector("#qa-ia")?.classList.toggle("hidden", mode !== "IA");
        };
        qaMode?.addEventListener("change", syncQaMode);
        

        /* pestañas del login: solo cambia #account-body, sin re-render completo */
        
        // arrastre horizontal de pestañas (móvil)
        const tabsBar = app.querySelector("#account-tabs") || app.querySelector(".account-tabs");
        if (tabsBar && !tabsBar.dataset.dragBound) {
          tabsBar.dataset.dragBound = "1";
          let startX = 0, scrollL = 0, dragging = false;
          tabsBar.addEventListener("touchstart", (e) => {
            startX = e.touches[0].pageX;
            scrollL = tabsBar.scrollLeft;
            dragging = true;
          }, { passive: true });
          tabsBar.addEventListener("touchmove", (e) => {
            if (!dragging) return;
            const dx = e.touches[0].pageX - startX;
            tabsBar.scrollLeft = scrollL - dx;
          }, { passive: true });
          tabsBar.addEventListener("touchend", () => { dragging = false; });
          // centrar activa
          const act = tabsBar.querySelector("button.active");
          if (act) {
            try { act.scrollIntoView({ inline: "center", block: "nearest" }); } catch (_) {}
          }
        }

        app.querySelectorAll("[data-account-tab]").forEach((button) => {
          button.onclick = () => {
            const tab = button.dataset.accountTab;
            state.accountTab = tab;
            app.querySelectorAll("[data-account-tab]").forEach((b) =>
              b.classList.toggle("active", b.dataset.accountTab === tab),
            );
            const sheet = app.querySelector(".sheet-account");
            if (sheet) sheet.classList.toggle("focus-body", tab !== "qr");
            const activeBtn = app.querySelector('[data-account-tab="' + tab + '"]');
            if (activeBtn && activeBtn.scrollIntoView) {
              try {
                activeBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
              } catch (_) {
                activeBtn.scrollIntoView();
              }
            }
            const body = app.querySelector("#account-body");
            if (!body) return;
            body.innerHTML = accountTab(tab);
            body.scrollTop = 0;
            bindAccountForms();
          };
        });
        app.querySelectorAll("[data-admin-tab]").forEach((button) =>
          button.addEventListener("click", () => {
            state.adminTab = button.dataset.adminTab;
            render();
          }),
        );



            
        function bindAccountForms() {
        const workspaceTabs = ["avisos", "base_datos"];
        const presentationForm = app.querySelector("#presentation-buttons-form");
        if (presentationForm) {
          presentationForm.querySelectorAll("[data-pres-image]").forEach((input) => input.addEventListener("change", async () => {
            const file = input.files?.[0]; if (!file) return;
            try { const row=input.closest("[data-presentation-row]"); const up=await send({action:"client_upload",kind:"presentacion_boton",fileName:file.name,fileData:await readDataUrl(file)}); row.querySelector("[data-pres-image-url]").value=up.url; }
            catch(error){ void appAlert(error.message||"No se pudo subir la imagen."); }
          }));
          presentationForm.querySelectorAll("[data-presentation-drag]").forEach((button) => {
            let start=null; button.onpointerdown=(ev)=>{start={x:ev.clientX,y:ev.clientY,left:parseFloat(button.style.left)||50,top:parseFloat(button.style.top)||30};button.setPointerCapture(ev.pointerId);};
            button.onpointermove=(ev)=>{if(!start)return;const rect=button.parentElement.getBoundingClientRect();const left=Math.max(8,Math.min(92,start.left+(ev.clientX-start.x)/rect.width*100));const top=Math.max(8,Math.min(92,start.top+(ev.clientY-start.y)/rect.height*100));button.style.left=left+"%";button.style.top=top+"%";const row=presentationForm.querySelector(`[data-presentation-row="${button.dataset.presentationDrag}"]`);row.querySelector("[data-pres-x]").value=left;row.querySelector("[data-pres-y]").value=top;};
            button.onpointerup=()=>{start=null;};
          });
          presentationForm.addEventListener("submit", async(ev)=>{ev.preventDefault();const rows=[...presentationForm.querySelectorAll("[data-presentation-row]")].map((r,i)=>({id:i===0?"experiencia":"estudios",titulo:r.querySelector("[data-pres-title]").value.trim()||(i===0?"Experiencia":"Estudios"),tipo:i===0?"experiencia":"estudios",ubicacion:r.querySelector("[data-pres-location]").value,imagen:r.querySelector("[data-pres-image-url]").value,forma:r.querySelector("[data-pres-shape]").value,fondo:r.querySelector("[data-pres-bg]").value,texto:r.querySelector("[data-pres-text]").value,borde:r.querySelector("[data-pres-border]").value,orden:Number(r.querySelector("[data-pres-order]")?.value||i+1),x:Number(r.querySelector("[data-pres-x]").value),y:Number(r.querySelector("[data-pres-y]").value)}));try{showLoader("Guardando botones…");const savedExtra={};try{const raw=String(state.account?.estilo_marco||"");if(raw.startsWith("{"))Object.assign(savedExtra,JSON.parse(raw));}catch(_){}rows.sort((a,b)=>a.orden-b.orden);const buttonsEnabled=presentationForm.querySelector("[data-pres-enabled]").checked;savedExtra.botones_presentacion=buttonsEnabled?rows:[];savedExtra.botones_presentacion_activo=buttonsEnabled;await send({action:"client_save",profile:{estilo_marco:JSON.stringify(savedExtra)}});state.account=await send({action:"client_get"});hideLoader();render();}catch(error){hideLoader();void appAlert(error.message||"No se pudieron guardar los botones.");}});
        }
        if (workspaceTabs.includes(state.accountTab) && !state._workspaceLoaded && !state._workspaceLoading) {
          state._workspaceLoading = true;
          void send({ action: "client_workspace_get" }).then((result) => {
            state._workspace = result;
            state._workspaceLoaded = true;
          }).catch((error) => {
            state._workspaceError = error.message || "No se pudieron cargar los módulos.";
          }).finally(() => {
            state._workspaceLoading = false;
            const body = app.querySelector("#account-body");
            if (body && workspaceTabs.includes(state.accountTab)) { body.innerHTML = state._workspaceError ? `<p class="message">${esc(state._workspaceError)}</p><button type="button" class="action" data-workspace-refresh>Reintentar</button>` : accountTab(state.accountTab); bindAccountForms(); }
          });
        }
        if (workspaceTabs.includes(state.accountTab)) {
          const body = app.querySelector("#account-body");
          const refreshWorkspace = async (query = "") => {
            state._workspaceLoading = true;
            try {
              const result = await send(query ? { action: "client_contacts_list", q: query } : { action: "client_workspace_get" });
              if (query) state._workspace = { ...(state._workspace || {}), contacts: result.contacts || [] };
              else state._workspace = result;
              state._workspaceLoaded = true; state._workspaceError = "";
            } catch (error) { state._workspaceError = error.message || "No se pudieron actualizar los datos."; }
            finally { state._workspaceLoading = false; if (body) body.innerHTML = accountTab(state.accountTab); bindAccountForms(); }
          };
          app.querySelector("[data-workspace-refresh]")?.addEventListener("click", () => { state._workspaceLoaded = false; void refreshWorkspace(); });
          app.querySelector("[data-contacts-refresh]")?.addEventListener("click", () => void refreshWorkspace(String(new FormData(app.querySelector("#workspace-contacts-search")).get("q")||"").trim()));
          const runContactSearch=()=>void refreshWorkspace(String(new FormData(app.querySelector("#workspace-contacts-search")).get("q")||"").trim());
          app.querySelector("[data-contacts-search]")?.addEventListener("click",runContactSearch);
          app.querySelector("#workspace-contacts-search")?.addEventListener("submit",(event)=>{event.preventDefault();runContactSearch();});
          app.querySelector("[data-contacts-pdf]")?.addEventListener("click",()=>{const rows=(state._workspace?.contacts||[]);const e=(v)=>String(v??"").replace(/[&<>\"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));const html=`<!doctype html><html><head><meta charset="utf-8"><title>Contactos WebPocket</title><style>body{font:12px Arial;padding:24px;color:#111}h1{font-size:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #aaa;padding:7px;text-align:left}th{background:#eee}</style></head><body><h1>Contactos WebPocket</h1><table><thead><tr><th>Nombre</th><th>Teléfono</th><th>Correo</th><th>Origen</th><th>Última actividad</th></tr></thead><tbody>${rows.map(c=>`<tr><td>${e(c.nombre)}</td><td>${e(c.telefono)}</td><td>${e(c.correo)}</td><td>${e(c.fuente)}</td><td>${e(c.ultima_interaccion)}</td></tr>`).join("")}</tbody></table><script>window.onload=()=>window.print()<\/script></body></html>`;const w=window.open("","_blank");if(!w){void appAlert("Permite las ventanas emergentes para guardar el PDF.");return;}w.document.write(html);w.document.close();});
          app.querySelector("[data-contact-select-all]")?.addEventListener("change",(event)=>{app.querySelectorAll("[data-contact-select]:not(:disabled)").forEach((check)=>check.checked=event.currentTarget.checked);});
          app.querySelectorAll("[data-contact-select]").forEach((check)=>check.addEventListener("change",()=>{const all=[...app.querySelectorAll("[data-contact-select]:not(:disabled)")],master=app.querySelector("[data-contact-select-all]");if(master)master.checked=all.length>0&&all.every((item)=>item.checked);}));
          app.querySelector("[data-contact-delete-selected]")?.addEventListener("click",async()=>{const items=[...app.querySelectorAll("[data-contact-select]:checked")].map((check)=>({id:check.dataset.contactId,table:check.dataset.contactTable})).filter((item)=>item.id&&item.table);if(!items.length){void appAlert("No hay registros seleccionados.");return;}if(!(await appConfirm(`¿Borrar ${items.length} registro(s) seleccionados?`)))return;try{await send({action:"client_contact_delete",items});state._workspaceLoaded=false;void refreshWorkspace();}catch(error){void appAlert(error.message||"No se pudieron borrar los registros.");}});
          const builder=app.querySelector("#client-form-builder");
          builder?.querySelector("[data-form-field-add]")?.addEventListener("click",()=>{const box=builder.querySelector("#custom-form-fields"),i=box.children.length;const row=document.createElement("div");row.className="card";row.dataset.formField="";row.style.cssText="display:grid;grid-template-columns:1fr 110px auto;gap:8px;align-items:center";row.innerHTML=`<input name="field_label_${i}" placeholder="Etiqueta del campo"><select name="field_type_${i}"><option value="text">Texto</option><option value="tel">Teléfono</option><option value="email">Correo</option><option value="textarea">Texto largo</option></select><button type="button" class="action danger" data-form-field-remove>×</button>`;box.appendChild(row);});
          builder?.addEventListener("click",(event)=>{if(event.target.closest("[data-form-field-remove]"))event.target.closest("[data-form-field]")?.remove();});
          const stage=builder?.querySelector("[data-form-phone-stage]"),drag=builder?.querySelector("[data-form-button-drag]");
          if(stage&&drag){let moving=false;drag.addEventListener("pointerdown",(event)=>{moving=true;drag.setPointerCapture(event.pointerId);});drag.addEventListener("pointerup",()=>moving=false);drag.addEventListener("pointermove",(event)=>{if(!moving)return;const r=stage.getBoundingClientRect(),x=Math.max(5,Math.min(95,(event.clientX-r.left)/r.width*100)),y=Math.max(5,Math.min(95,(event.clientY-r.top)/r.height*100));drag.style.left=x+"%";drag.style.top=y+"%";builder.querySelector('[name="pos_x"]').value=x;builder.querySelector('[name="pos_y"]').value=y;});}
          builder?.querySelector("[data-form-background]")?.addEventListener("change",async(event)=>{const file=event.target.files?.[0];if(!file)return;try{const data=await readDataUrl(file),uploaded=await send({action:"client_upload",kind:"form_background",fileName:file.name,fileData:data});builder.querySelector('[name="fondo_url"]').value=uploaded.url;stage.style.background=`linear-gradient(#0005,#0005),url('${uploaded.url}') center/cover`;builder.querySelector("[data-form-background-status]").textContent="Imagen cargada";}catch(error){void appAlert(error.message||"No se pudo subir la imagen.");}});
          builder?.addEventListener("submit",async(event)=>{event.preventDefault();const f=event.currentTarget,fd=new FormData(f),fields=[...f.querySelectorAll("[data-form-field]")].map((row,i)=>{const label=String(row.querySelector('input[name^="field_label_"]')?.value||"").trim(),tipo=row.querySelector('select[name^="field_type_"]')?.value||"text",key=label.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"")||`campo_${i+1}`;return{key,label,tipo,obligatorio:true};}).filter(x=>x.label);if(!fields.length){void appAlert("Añade al menos un campo.");return;}try{showLoader("Guardando formulario…");const cfg={activo:f.querySelector('[name="activo"]').checked,titulo:String(fd.get("titulo")||"Déjanos tus datos"),boton:String(fd.get("boton")||"Enviar"),fondo_url:String(fd.get("fondo_url")||""),pos_x:Number(fd.get("pos_x")||50),pos_y:Number(fd.get("pos_y")||82),campos:fields};await send({action:"client_form_config_save",formulario:cfg});state.account=await send({action:"client_get"});hideLoader();void appAlert("Formulario guardado.");render();}catch(error){hideLoader();void appAlert(error.message||"No se pudo guardar el formulario.");}});
          app.querySelectorAll("#workspace-notice-form [name=texto_color],#workspace-notice-form [name=fondo_color],#workspace-notice-form [name=opacidad],#workspace-notice-form [name=tamano_texto]").forEach((input)=>input.addEventListener("input",()=>{const f=app.querySelector("#workspace-notice-form"),d=f?.querySelector("[data-notice-drag]");if(!f||!d)return;d.style.color=f.querySelector("[name=texto_color]")?.value||"#fff";d.style.background=f.querySelector("[name=fondo_color]")?.value||"#111827";d.style.opacity=String(Number(f.querySelector("[name=opacidad]")?.value||90)/100);d.style.fontSize=(Number(f.querySelector("[name=tamano_texto]")?.value||16))+"px";}));
          app.querySelector("#workspace-notice-form")?.addEventListener("input", (event) => {
            const form=event.currentTarget; const title=String(form.querySelector('[name="titulo"]')?.value||"Publicidad").trim()||"Publicidad";
            const content=String(form.querySelector('[name="contenido"]')?.value||"Escribe aquí tu aviso.");
            const preview=form.querySelector("[data-notice-preview]"); if(preview) preview.textContent=title+" · "+content;
            const position=form.querySelector('[name="posicion"]')?.value||"espacio_publicitario";
            const positionPreview=form.querySelector("[data-preview-position]");
            if(positionPreview){positionPreview.dataset.previewPosition=position;const note=positionPreview.querySelector("small");if(note)note.textContent="El anuncio se mostrará en: "+position.replaceAll("_"," ")+".";
            }
          });
          const noticeForm=app.querySelector("#workspace-notice-form");
          const syncNoticeMode=()=>{if(!noticeForm)return;const closed=noticeForm.querySelector('[name="tipo"]')?.value==="cerrado";noticeForm.querySelectorAll("[data-notice-not-closed]").forEach((el)=>{el.hidden=closed;el.style.display=closed?"none":""});noticeForm.querySelectorAll("[data-notice-ad-only]").forEach((el)=>{el.hidden=closed;el.style.display=closed?"none":"";el.querySelectorAll("input,select,textarea").forEach((field)=>field.disabled=closed);});noticeForm.querySelectorAll("[data-notice-closed-only]").forEach((el)=>{el.hidden=!closed;el.style.display=closed?"":"none"});const h=noticeForm.parentElement?.querySelector("[data-notice-saved-heading]"),list=noticeForm.parentElement?.querySelector("[data-notice-saved-list]");if(h)h.hidden=!closed;if(list)list.hidden=!closed;const area=noticeForm.querySelector("[data-closed-area]");if(area){area.hidden=!closed;area.style.display=closed?"":"none";}const title=noticeForm.querySelector('[name="titulo"]');if(title){title.required=closed;if(!closed)title.value="";}const activeLabel=noticeForm.querySelector("[data-notice-active-label]"),active=noticeForm.querySelector('[name="activo"]');if(activeLabel)activeLabel.textContent=closed?(active?.checked?"Cerrado · franja visible":"Abierto"):"Aviso activo";const schedule=noticeForm.querySelector('[name="programar"]'),scheduleBox=noticeForm.querySelector("[data-notice-schedule]");if(scheduleBox){scheduleBox.hidden=!schedule?.checked;scheduleBox.querySelectorAll("input").forEach((input)=>{input.disabled=!schedule?.checked;if(!schedule?.checked)input.value="";});}const drag=noticeForm.querySelector("[data-notice-drag]");if(drag&&closed)drag.textContent="FRANJA · NEGOCIO CERRADO";};
          noticeForm?.querySelectorAll("[data-notice-section]").forEach((button)=>button.addEventListener("click",()=>{state.noticeSection=button.dataset.noticeSection==="cerrado"?"cerrado":"aviso";noticeForm.querySelectorAll("[data-notice-section]").forEach((tab)=>tab.classList.toggle("active",tab===button));const kind=noticeForm.querySelector('[name="tipo"]');if(kind){kind.value=state.noticeSection==="cerrado"?"cerrado":"programado";kind.dispatchEvent(new Event("change",{bubbles:true}));}}));
          noticeForm?.querySelector('[name="tipo"]')?.addEventListener("change",syncNoticeMode);
          noticeForm?.querySelector('[name="programar"]')?.addEventListener("change",syncNoticeMode); noticeForm?.querySelector('[name="activo"]')?.addEventListener("change",()=>{const active=noticeForm.querySelector('[name="activo"]'),label=noticeForm.querySelector("[data-notice-active-label]");if(label&&noticeForm.querySelector('[name="tipo"]')?.value==="cerrado")label.textContent=active?.checked?"Cerrado · franja visible":"Abierto";});
          noticeForm?.querySelector('[name="destino_tipo"]')?.addEventListener("change",(event)=>{const input=noticeForm.querySelector('[name="enlace_destino"]');if(input)input.placeholder=event.target.value==="whatsapp"?"999888777":"https://tusitio.com";});
          noticeForm?.querySelector('[name="media_file"]')?.addEventListener("change",(event)=>{const file=event.target.files?.[0];if(file&&!["image/gif","image/jpeg","image/png"].includes(String(file.type||"").toLowerCase())){event.target.value="";void appAlert("El archivo debe ser GIF, JPG o PNG.");}});
          syncNoticeMode();
          const noticeStage=app.querySelector("[data-notice-stage]"), noticeDrag=app.querySelector("[data-notice-drag]");
          if(noticeStage&&noticeDrag){let moving=false;noticeDrag.addEventListener("pointerdown",(ev)=>{moving=true;noticeDrag.setPointerCapture(ev.pointerId);});noticeDrag.addEventListener("pointerup",()=>{moving=false;});noticeDrag.addEventListener("pointermove",(ev)=>{if(!moving)return;const r=noticeStage.getBoundingClientRect(),x=Math.max(5,Math.min(95,((ev.clientX-r.left)/r.width)*100)),y=Math.max(5,Math.min(95,((ev.clientY-r.top)/r.height)*100));noticeDrag.style.left=x+"%";noticeDrag.style.top=y+"%";const form=noticeStage.closest("form");if(form){form.querySelector("[name=pos_x]").value=String(x);form.querySelector("[name=pos_y]").value=String(y);}});}
          const menuStage=app.querySelector("[data-menu-stage]"),menuDrag=app.querySelector("[data-menu-drag]");
          if(menuStage&&menuDrag){let moving=false;menuDrag.addEventListener("pointerdown",(ev)=>{moving=true;menuDrag.setPointerCapture(ev.pointerId);});menuDrag.addEventListener("pointerup",()=>{moving=false;});menuDrag.addEventListener("pointermove",(ev)=>{if(!moving)return;const r=menuStage.getBoundingClientRect(),x=Math.max(5,Math.min(95,((ev.clientX-r.left)/r.width)*100)),y=Math.max(5,Math.min(95,((ev.clientY-r.top)/r.height)*100));menuDrag.style.left=x+"%";menuDrag.style.top=y+"%";const form=menuStage.closest("form");if(form){form.querySelector("[name=menu_pos_x]").value=String(x);form.querySelector("[name=menu_pos_y]").value=String(y);}});}
          if(noticeForm){
            const itemHost=noticeForm.querySelector("[data-notice-items]");
            const makeNoticeItem=(saved={})=>{
              const item=document.createElement("article");item.className="card";item.setAttribute("data-notice-item","");item.style.cssText="padding:14px;margin:12px 0";item.dataset.noticeId=String(saved.id||"");
              item.innerHTML='<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>Aviso</b><button type="button" class="action danger" data-notice-remove>Quitar</button></div><label class="field">Título<input name="item_titulo" maxlength="100" placeholder="Título del aviso" required></label><label class="field">Imagen o GIF<input name="item_file" type="file" accept=".gif,.jpg,.jpeg,.png,image/gif,image/jpeg,image/png"></label><label class="field">O URL de imagen<input name="item_media_url" type="url" placeholder="https://..."></label><div class="grid2"><label class="field">Desde (opcional)<input name="item_fecha_inicio" type="datetime-local"></label><label class="field">Hasta (opcional)<input name="item_fecha_fin" type="datetime-local"></label></div><small>Sin fechas, el aviso se muestra de inmediato.</small><div class="grid2"><label class="field">Destino al tocar<select name="item_destino_tipo"><option value="whatsapp">WhatsApp</option><option value="enlace">Enlace web</option></select></label><label class="field">Número o URL<input name="item_destino" type="tel" placeholder="999888777"></label></div>';
              const title=item.querySelector('[name="item_titulo"]'),media=item.querySelector('[name="item_media_url"]'),from=item.querySelector('[name="item_fecha_inicio"]'),to=item.querySelector('[name="item_fecha_fin"]'),destType=item.querySelector('[name="item_destino_tipo"]'),dest=item.querySelector('[name="item_destino"]');
              title.value=String(saved.titulo||"");media.value=String(saved.media_url||"");
              const local=(v)=>{if(!v)return"";const d=new Date(v);return Number.isNaN(d.getTime())?"":new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
              from.value=local(saved.fecha_inicio);to.value=local(saved.fecha_fin);
              const urlDest=String(saved.enlace_url||"");destType.value=urlDest?"enlace":"whatsapp";dest.type=urlDest?"url":"tel";dest.placeholder=urlDest?"https://tusitio.com":"999888777";dest.value=urlDest||String(saved.enlace_whatsapp||"");
              destType.addEventListener("change",()=>{dest.placeholder=destType.value==="whatsapp"?"999888777":"https://tusitio.com";dest.type=destType.value==="whatsapp"?"tel":"url";});
              item.querySelector('[name="item_file"]').addEventListener("change",(event)=>{const file=event.target.files?.[0];if(file&&!["image/gif","image/jpeg","image/png"].includes(String(file.type||"").toLowerCase())){event.target.value="";void appAlert("El archivo debe ser GIF, JPG o PNG.");}});
              item.querySelector("[data-notice-remove]").addEventListener("click",async()=>{if(item.dataset.noticeId){if(!await appConfirm("¿Quitar este aviso guardado?"))return;try{await send({action:"client_notice_delete",id:item.dataset.noticeId});item.remove();if(state._workspace?.notices)state._workspace.notices=state._workspace.notices.filter((row)=>String(row.id)!==String(item.dataset.noticeId));if(!itemHost.querySelector("[data-notice-item]"))makeNoticeItem();state._workspaceLoaded=true;}catch(error){void appAlert(error.message||"No se pudo quitar el aviso.");}}else{item.remove();if(!itemHost.querySelector("[data-notice-item]"))makeNoticeItem();}});
              itemHost.appendChild(item);return item;
            };
            try{const savedItems=JSON.parse(itemHost?.dataset.noticeRecords||"[]");savedItems.forEach((row)=>makeNoticeItem(row));}catch(_){}
            if(itemHost&&!itemHost.querySelector("[data-notice-item]"))makeNoticeItem();
            noticeForm.querySelector("[data-notice-add]")?.addEventListener("click",()=>makeNoticeItem());
            noticeForm.addEventListener("submit",async(event)=>{
              event.preventDefault();const form=event.currentTarget,values=Object.fromEntries(new FormData(form).entries()),closed=values.tipo==="cerrado";
              try{
                if(closed){
                  showLoader("Guardando configuración de cierre…");values.posicion=values.area_cierre||"portada";
                  if(values.programar&&values.fecha_inicio)values.fecha_inicio=new Date(values.fecha_inicio).toISOString();else values.fecha_inicio=null;
                  if(values.programar&&values.fecha_fin)values.fecha_fin=new Date(values.fecha_fin).toISOString();else values.fecha_fin=null;delete values.programar;
                  await send({action:"client_notice_save",notice:values});
                }else{
                  const items=[...form.querySelectorAll("[data-notice-item]")];if(!items.length)throw new Error("Añade al menos un aviso.");
                  for(const item of items){const st=item.querySelector('[name="item_fecha_inicio"]').value,fn=item.querySelector('[name="item_fecha_fin"]').value;if(st&&fn&&new Date(fn).getTime()<=new Date(st).getTime())throw new Error("La fecha de término debe ser posterior a la fecha de inicio.");}
                  showLoader("Guardando avisos…");
                  const base={...values,tipo:"programado",contenido:"",posicion:values.posicion||"portada",activo:values.activo==="on",pos_x:Number(values.pos_x||50),pos_y:Number(values.pos_y||78),ancho_px:Number(values.ancho_px||212),alto_px:Number(values.alto_px||86),duracion_segundos:Number(values.duracion_segundos||8),intervalo_minutos:0};
                  for(const key of ["programar","fecha_inicio","fecha_fin","titulo","media_url","media_file","item_titulo","item_media_url","item_fecha_inicio","item_fecha_fin","item_destino_tipo","item_destino","item_file","area_cierre","enlace_destino","destino_tipo"])delete base[key];
                  for(const item of items){
                    const title=String(item.querySelector('[name="item_titulo"]').value||"").trim(),file=item.querySelector('[name="item_file"]').files?.[0],typedUrl=String(item.querySelector('[name="item_media_url"]').value||"").trim(),target=String(item.querySelector('[name="item_destino"]').value||"").trim(),targetType=item.querySelector('[name="item_destino_tipo"]').value;
                    if(!title)throw new Error("Escribe el título de cada aviso.");if(!file&&!typedUrl)throw new Error("Cada aviso necesita una imagen subida o una URL.");if(typedUrl&&!/^https?:\/\//i.test(typedUrl))throw new Error("La URL de imagen debe comenzar con https://");if(!target)throw new Error("Indica un número de WhatsApp o una URL de destino.");
                    let mediaUrl=typedUrl;
                    if(file){if(file.size>50*1024*1024)throw new Error("La imagen no puede superar 50 MB.");if(!["image/gif","image/jpeg","image/png"].includes(String(file.type||"").toLowerCase()))throw new Error("El archivo debe ser GIF, JPG o PNG.");const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||""));reader.onerror=reject;reader.readAsDataURL(file);});const uploaded=await send({action:"client_upload",kind:"aviso",fileName:file.name,fileData:dataUrl});mediaUrl=uploaded.url||uploaded.publicUrl||"";}
                    let enlace_whatsapp="",enlace_url="";
                    if(targetType==="whatsapp"){enlace_whatsapp=target.replace(/\D/g,"");if(!/^[0-9]{9}$/.test(enlace_whatsapp))throw new Error("WhatsApp debe tener exactamente 9 dígitos.");}else{if(!/^https?:\/\//i.test(target))throw new Error("El enlace web debe comenzar con https://");enlace_url=target;}
                    const start=String(item.querySelector('[name="item_fecha_inicio"]').value||""),finish=String(item.querySelector('[name="item_fecha_fin"]').value||"");
                    const response=await send({action:"client_notice_save",notice:{...base,id:item.dataset.noticeId||undefined,titulo:title,media_url:mediaUrl,tipo_media:"imagen",fecha_inicio:start?new Date(start).toISOString():null,fecha_fin:finish?new Date(finish).toISOString():null,enlace_url,enlace_whatsapp}});
                    const savedId=response.notice?.id||response.id;if(savedId)item.dataset.noticeId=String(savedId);
                  }
                }
                hideLoader();await appAlert(closed?"Configuración de cierre guardada.":"Avisos guardados. Permanecerán aquí hasta que los quites.");if(closed){state._workspaceLoaded=false;void refreshWorkspace();}else{state._workspaceLoaded=false;void refreshWorkspace();}
              }catch(error){hideLoader();void appAlert(error.message||"No se pudo guardar la configuración.");}
            });
            const stage=noticeForm.querySelector("[data-notice-stage]"),drag=noticeForm.querySelector("[data-notice-drag]"),width=noticeForm.querySelector('[name="ancho_px"]'),height=noticeForm.querySelector('[name="alto_px"]');
            const syncSize=()=>{if(!stage||!drag)return;const w=Number(width?.value||212),h=Number(height?.value||86),rect=stage.getBoundingClientRect();drag.style.width=Math.min(w,stage.clientWidth-12)+"px";drag.style.height=Math.min(h,stage.clientHeight-12)+"px";const wl=noticeForm.querySelector("[data-notice-width-value]"),hl=noticeForm.querySelector("[data-notice-height-value]");if(wl)wl.textContent=w+" px";if(hl)hl.textContent=h+" px";const hw=Math.min(47,drag.getBoundingClientRect().width/rect.width*50),hh=Math.min(47,drag.getBoundingClientRect().height/rect.height*50),x=Number(noticeForm.querySelector('[name="pos_x"]').value||50),y=Number(noticeForm.querySelector('[name="pos_y"]').value||78);drag.style.left=Math.max(hw,Math.min(100-hw,x))+"%";drag.style.top=Math.max(hh,Math.min(100-hh,y))+"%";};
            width?.addEventListener("input",syncSize);height?.addEventListener("input",syncSize);syncSize();
          }
          app.querySelectorAll("[data-refresh-valuaciones]").forEach((button)=>button.addEventListener("click",async()=>{try{showLoader("Actualizando opiniones…");const fresh=await send({action:"client_get"});if(fresh.client)state.account=fresh.client;state.account.valoraciones=fresh.valoraciones||[];hideLoader();render();}catch(e){hideLoader();void appAlert(e.message||"No se pudieron cargar las opiniones.");}}));
          app.querySelectorAll("[data-notice-edit]").forEach((button) => button.addEventListener("click", () => { const notice=(state._workspace?.notices||[]).find((n)=>String(n.id)===String(button.dataset.noticeEdit)); const form=app.querySelector("#workspace-notice-form"); if(!notice||!form)return; for(const [key,value] of Object.entries(notice)){const field=form.elements.namedItem(key); if(field&&field.type!=="file"&&field.type!=="checkbox")field.value=value??"";} const dest=form.querySelector("[name=destino_tipo]");if(dest){dest.value=/^https?:\/\//i.test(String(notice.enlace_destino||""))?"enlace":"whatsapp";dest.dispatchEvent(new Event("change",{bubbles:true}));} const active=form.querySelector("[name=activo]"); if(active)active.checked=!!notice.activo; const schedule=form.querySelector("[name=programar]");if(schedule)schedule.checked=!!(notice.fecha_inicio||notice.fecha_fin); syncNoticeMode(); if(notice.tipo==="cerrado"){const area=form.querySelector("[name=area_cierre]");if(area)area.value=notice.posicion||"portada";} const marker=form.querySelector("[data-notice-drag]");if(marker){marker.style.left=String(notice.pos_x||50)+"%";marker.style.top=String(notice.pos_y||78)+"%";}const preview=form.querySelector("[data-notice-preview]");if(preview)preview.textContent=(notice.titulo||"")+" · "+(notice.contenido||""); form.scrollIntoView({behavior:"smooth",block:"start"}); }));
          app.querySelectorAll("[data-notice-toggle]").forEach((toggle) => toggle.addEventListener("change", async () => { const notice=(state._workspace?.notices||[]).find((n)=>String(n.id)===String(toggle.dataset.noticeToggle));if(!notice)return;try{await send({action:"client_notice_save",notice:{...notice,activo:toggle.checked}});void refreshWorkspace();}catch(error){toggle.checked=!toggle.checked;void appAlert(error.message||"No se pudo actualizar el aviso.");} }));
          app.querySelectorAll("[data-notice-delete]").forEach((button) => button.addEventListener("click", async () => {
            if (!await appConfirm("¿Eliminar este aviso?")) return;
            try { await send({ action: "client_notice_delete", id: button.dataset.noticeDelete }); state._workspaceLoaded = false; void refreshWorkspace(); }
            catch (error) { void appAlert(error.message); }
          }));
                    const gameForm=app.querySelector("#workspace-game-form");
          if(gameForm){
            const editor=gameForm.querySelector("[data-wheel-editor]"), prizeInput=gameForm.querySelector('[name="premios_json"]'), wheel=gameForm.querySelector("[data-wheel-preview]");
            const colors=["#f59e0b","#ef4444","#10b981","#3b82f6","#a855f7","#ec4899","#14b8a6","#f97316"];
            const makePrizeRow=(source,index)=>{const row=document.createElement("div");row.className="card";row.setAttribute("data-wheel-segment","");row.style.cssText="margin:8px 0;padding:10px";row.dataset.prize=JSON.stringify(source||{});const nl=document.createElement("label");nl.textContent="Nombre del premio";const name=document.createElement("input");name.setAttribute("data-wheel-name","");name.maxLength=50;name.value=String(source.nombre||source.name||source.descripcion||("Opción "+(index+1)));nl.appendChild(name);const il=document.createElement("label");il.textContent="Imagen (URL opcional)";const image=document.createElement("input");image.setAttribute("data-wheel-image","");image.placeholder="https://...";image.value=String(source.imagen_url||source.image_url||source.imagen||"");il.appendChild(image);const del=document.createElement("button");del.type="button";del.className="action danger";del.setAttribute("data-wheel-remove","");del.textContent="Quitar opción";row.append(nl,il,del);return row;};
            const readPrizes=()=>[...editor.querySelectorAll("[data-wheel-segment]")].map((row)=>{let p={};try{p=JSON.parse(row.dataset.prize||"{}")}catch(_){}p.nombre=row.querySelector("[data-wheel-name]").value.trim()||"Premio";p.imagen_url=row.querySelector("[data-wheel-image]").value.trim();return p;});
            const renderWheel=()=>{const prizes=readPrizes();prizeInput.value=JSON.stringify(prizes);if(!wheel)return;if(!prizes.length){wheel.style.background="#1e293b";wheel.innerHTML="";const empty=document.createElement("span");empty.textContent="Añade opciones";empty.style.cssText="position:absolute;inset:0;display:grid;place-items:center;color:white";wheel.appendChild(empty);return;}const step=100/prizes.length;wheel.style.background="conic-gradient("+prizes.map((_,i)=>colors[i%colors.length]+" "+(i*step)+"% "+((i+1)*step)+"%").join(",")+")";wheel.innerHTML="";prizes.forEach((p,i)=>{const angle=i*360/prizes.length+180/prizes.length-90;const label=document.createElement("div");label.style.cssText="position:absolute;left:50%;top:50%;width:46%;height:38px;display:flex;align-items:center;gap:3px;transform:translateY(-50%) rotate("+angle+"deg);transform-origin:left center;color:#111827;font-weight:900;font-size:10px;text-shadow:0 1px #fff";if(/^https?:\/\//i.test(p.imagen_url||"")){const img=document.createElement("img");img.src=p.imagen_url;img.alt="";img.style.cssText="width:44px;height:44px;object-fit:cover;border-radius:10px";label.appendChild(img);}const text=document.createElement("span");text.textContent=p.nombre;text.style.cssText="max-width:80px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";label.appendChild(text);wheel.appendChild(label);});const hub=document.createElement("span");hub.style.cssText="position:absolute;left:50%;top:50%;width:22px;height:22px;border-radius:50%;background:white;transform:translate(-50%,-50%);border:3px solid #111827";wheel.appendChild(hub);};
            let initial=[];try{initial=JSON.parse(prizeInput.value||"[]")}catch(_){}if(Array.isArray(initial))initial.forEach((p,i)=>editor.appendChild(makePrizeRow(p,i)));
            gameForm.addEventListener("input",(event)=>{if(event.target.matches("[data-wheel-name],[data-wheel-image]"))renderWheel();});
            gameForm.addEventListener("click",(event)=>{const row=event.target.closest("[data-wheel-segment]");if(event.target.closest("[data-wheel-add]")){event.preventDefault();const n=editor.children.length+1;const prize={nombre:"Opción "+n,tipo:"sin_premio",valor:0,moneda:"PEN",peso_sorteo:1,stock:0};editor.appendChild(makePrizeRow(prize,n-1));renderWheel();}else if(event.target.closest("[data-wheel-remove]")&&row){event.preventDefault();row.remove();renderWheel();}});
            renderWheel();
          }
          app.querySelector("#workspace-game-form")?.addEventListener("submit", async (event) => {
            event.preventDefault(); const form = event.currentTarget; const values = Object.fromEntries(new FormData(form).entries());
            try {
              const prizes = JSON.parse(String(values.premios_json || "[]"));
              if (!Array.isArray(prizes)) throw new Error("La lista de premios debe ser un arreglo JSON.");
              values.activo = form.querySelector('[name="activo"]').checked;
              values.premios = prizes;
              if (values.fecha_inicio) values.fecha_inicio = new Date(values.fecha_inicio).toISOString();
              else values.fecha_inicio = null;
              if (values.fecha_fin) values.fecha_fin = new Date(values.fecha_fin).toISOString();
              else values.fecha_fin = null;
              showLoader("Guardando juego…");
              await send({ action: "client_game_save", game: values });
              state._workspaceLoaded = false; state._workspaceGameEdit = null; hideLoader(); void refreshWorkspace();
            } catch (error) { hideLoader(); void appAlert(error.message || "No se pudo guardar el juego."); }
          });
          app.querySelectorAll("[data-game-delete]").forEach((button)=>button.addEventListener("click",async()=>{try{await send({action:"client_game_delete",id:button.dataset.gameDelete});state._workspaceLoaded=false;void refreshWorkspace();}catch(error){void appAlert(error.message||"No se pudo borrar el juego.");}}));
          app.querySelectorAll("[data-game-attempt-done]").forEach((button)=>button.addEventListener("click",async()=>{try{await send({action:"client_game_attempt_status",id:button.dataset.gameAttemptDone,estado:"entregado"});state._workspaceLoaded=false;void refreshWorkspace();}catch(error){void appAlert(error.message);}}));
          app.querySelectorAll("[data-game-edit]").forEach((button) => button.addEventListener("click", () => {
            state._workspaceGameEdit = button.dataset.gameEdit; if (body) body.innerHTML = accountTab("juegos"); bindAccountForms();
          }));
          app.querySelector("[data-game-new]")?.addEventListener("click", () => {
            state._workspaceGameEdit = null; if (body) body.innerHTML = accountTab("juegos"); bindAccountForms();
          });
        }
        // La navegación IA debe enlazarse fuera del bloque de herramientas de Juegos/Avisos.
        app.querySelectorAll("[data-ia-sub]").forEach((button)=>button.addEventListener("click",()=>{
          const sub=button.dataset.iaSub||"info"; state.iaSub=sub;
          app.querySelectorAll("[data-ia-sub]").forEach((tab)=>tab.classList.toggle("active",tab===button));
          app.querySelectorAll("[data-ia-panel]").forEach((panel)=>{const active=panel.dataset.iaPanel===sub;panel.hidden=!active;panel.style.display=active?"block":"none";});
        }));
        app.querySelectorAll("[data-ia-tabs-dir]").forEach((button)=>button.addEventListener("click",()=>{
          const tabs=app.querySelector("#ia-subtabs"); if(tabs)tabs.scrollBy({left:Number(button.dataset.iaTabsDir||1)*160,behavior:"smooth"});
        }));
        if (state.accountTab === "colors" && state.formatSub === "botones" && !state._menuActionsLoaded && !state._menuActionsLoading) {
          state._menuActionsLoading = true;
          void send({ action: "client_menu_actions_get" }).then((result) => { state._menuActions = result.actions || []; state._menuActionsLoaded = true; })
            .catch((error) => { state._menuActionsError = error.message || "No se pudieron cargar los botones."; })
            .finally(() => { state._menuActionsLoading = false; const body=app.querySelector("#account-body"); if(body && state.accountTab==="colors" && state.formatSub==="botones"){body.innerHTML=accountTab("colors");bindAccountForms();} });
        }
        app.querySelector("#custom-menu-actions-form")?.addEventListener("change", (event) => {
          if(!event.target.matches('[name^="target_"]'))return;
          const row=event.target.closest(".workspace-menu-action"), input=row?.querySelector('[name^="destino_"]');
          if(input){input.disabled=event.target.value.startsWith("module:");if(input.disabled)input.value="";}
        });
        app.querySelector("#custom-menu-actions-form")?.addEventListener("submit", async (event) => {
          event.preventDefault(); const form=event.currentTarget; const data=new FormData(form);
          const actions=[0,1,2,3,4,5].map((i)=>{const target=String(data.get(`target_${i}`)||"module:products");const isModule=target.startsWith("module:");return {etiqueta:String(data.get(`label_${i}`)||"").trim(),tipo_destino:isModule?"modulo":target,destino:isModule?target.slice(7):String(data.get(`destino_${i}`)||"").trim(),mostrar_en_portada:data.has(`portada_${i}`)};}).filter((x)=>x.etiqueta&&x.destino);
          try { await send({action:"client_menu_actions_save",actions}); state._menuActions=actions.map((x,i)=>({...x,clave:`accion_${i+1}`,orden:i+1})); state._menuActionsLoaded=true; void appAlert("Botones guardados."); }
          catch(error){void appAlert(error.message||"No se pudieron guardar los botones.");}
        });
        if (state.accountTab === "subastas") {
          const body = app.querySelector("#account-body");
          app.querySelectorAll("[data-auction-section]").forEach((button) => button.addEventListener("click", () => {
            state._auctionSection = button.dataset.auctionSection === "analisis" ? "analisis" : "configuracion";
            state._auctionAnalysisSelected = null;
            if (body) body.innerHTML = accountTab("subastas");
            bindAccountForms();
          }));
          app.querySelectorAll("[data-auction-analysis-open]").forEach((row) => row.addEventListener("click", (event) => {
            if (event.target.closest("a")) return;
            state._auctionAnalysisSelected = row.dataset.auctionAnalysisOpen;
            if (body) body.innerHTML = accountTab("subastas");
            bindAccountForms();
          }));
          app.querySelector("[data-auction-analysis-back]")?.addEventListener("click", () => {
            state._auctionAnalysisSelected = null;
            if (body) body.innerHTML = accountTab("subastas");
            bindAccountForms();
          });
          app.querySelector("[data-auction-share]")?.addEventListener("click", async (event) => {
            const auction=(state._auctions||[]).find(x=>String(x.id)===String(event.currentTarget.dataset.auctionShare));
            if(!auction)return;
            const product=(state.account?.products||[]).find(x=>String(x.id)===String(auction.producto_id));
            const title=auction.titulo||product?.descripcion||"Subasta";
            const fileName=`participantes-${String(title).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")||"subasta"}.pdf`;
            const pdf=makeAuctionPdf(title,auction.moneda||"PEN",auctionRankedParticipants(auction.id));
            try {
              const file=new File([pdf],fileName,{type:"application/pdf"});
              if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){
                await navigator.share({title:`Participantes: ${title}`,text:"Ranking de participantes de la subasta.",files:[file]});
                return;
              }
            } catch(error) { if(error?.name==="AbortError")return; }
            const url=URL.createObjectURL(pdf), link=document.createElement("a");
            link.href=url;link.download=fileName;document.body.appendChild(link);link.click();link.remove();
            window.setTimeout(()=>URL.revokeObjectURL(url),30000);
            void appAlert("Se descargó el PDF con los participantes en una tabla ordenada y con enlaces directos a WhatsApp.");
          });
          const refreshAuctionAdmin = async (silent = false) => {
            if (state._auctionsLoading) return;
            state._auctionsLoading = true;
            try {
              const result = await send({ action: "client_auctions_list" });
              const incomingOffers = result.offers || [];
              let newParticipant = false;
              for (const offer of incomingOffers) {
                const key = auctionAlertParticipantKey(offer);
                if (!key) continue;
                if (!state._auctionAlertSeenReady) state._auctionAlertSeen.add(key);
                else if (!state._auctionAlertSeen.has(key)) {
                  state._auctionAlertSeen.add(key);
                  newParticipant = true;
                }
              }
              state._auctionAlertSeenReady = true;
              if (newParticipant && state._auctionAlertSoundEnabled) playAuctionAlertSound();
              state._auctions = result.auctions || [];
              state._auctionOffers = incomingOffers;
              state._auctionsLoaded = true;
              state._auctionsError = "";
            } catch (error) {
              state._auctionsError = error.message || "No se pudieron cargar las subastas.";
            } finally {
              state._auctionsLoading = false;
              const target = app.querySelector("#account-body");
              if (!silent && target && state.accountTab === "subastas") {
                target.innerHTML = state._auctionsError
                  ? `<p class="message">${esc(state._auctionsError)}</p><button type="button" class="action" id="auction-refresh">Reintentar</button>`
                  : accountTab("subastas");
                bindAccountForms();
              }
            }
          };
          app.querySelectorAll("[data-auction-analysis-refresh]").forEach((button)=>button.addEventListener("click",()=>{state._auctionsLoaded=false;state._auctionsError="";void refreshAuctionAdmin();}));
          if (!state._auctionsLoaded && !state._auctionsLoading) void refreshAuctionAdmin();
          app.querySelector("[data-auction-alert-toggle]")?.addEventListener("click", async (event) => {
            const button = event.currentTarget;
            if (!state._auctionAlertSoundEnabled) {
              const ready = await enableAuctionAlertAudio();
              if (!ready) return void appAlert("Este navegador no permite activar el aviso sonoro.");
              state._auctionAlertSoundEnabled = true;
              try { localStorage.setItem("wp_auction_alert_sound", "1"); } catch (_) {}
            } else {
              state._auctionAlertSoundEnabled = false;
              try { localStorage.setItem("wp_auction_alert_sound", "0"); } catch (_) {}
            }
            button.classList.toggle("is-active", state._auctionAlertSoundEnabled);
            button.setAttribute("aria-pressed", String(state._auctionAlertSoundEnabled));
            button.textContent = state._auctionAlertSoundEnabled ? "🔔 Aviso sonoro activo" : "🔕 Activar aviso sonoro";
          });
          if (!window._wpAuctionAlertPollTimer) {
            window._wpAuctionAlertPollTimer = window.setInterval(() => {
              if (state.panel === "account" && state.accountTab === "subastas" && state.auth && !state._auctionsLoading) void refreshAuctionAdmin(true);
            }, 4000);
          }
          app.querySelector("#auction-refresh")?.addEventListener("click", () => {
            state._auctionsLoaded = false; state._auctionsError = ""; void refreshAuctionAdmin();
          });
          app.querySelector("#auction-cancel-edit")?.addEventListener("click", () => {
            state._auctionEditing = null;
            if (body) body.innerHTML = accountTab("subastas");
            bindAccountForms();
          });
          app.querySelector("#auction-add-field")?.addEventListener("click", () => {
            const fields = app.querySelector("#auction-fields");
            if (!fields) return;
            const key = `campo_${Date.now().toString(36)}`;
            fields.insertAdjacentHTML("beforeend", auctionFieldEditor({ key, label: "", tipo: "text", obligatorio: false }));
          });
          app.querySelector("#auction-fields")?.addEventListener("input", (event) => {
            if (!event.target.matches("[data-auction-field-label]")) return;
            const row = event.target.closest("[data-auction-field-row]");
            const keyInput = row?.querySelector("[data-auction-field-key]");
            if (!keyInput) return;
            keyInput.value = String(event.target.value || "campo").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "campo";
          });
          app.querySelectorAll("[data-auction-remove-field]").forEach((button) => button.addEventListener("click", () => {
            const fields = app.querySelectorAll("[data-auction-field-row]");
            if (fields.length <= 1) return void appAlert("La participación debe solicitar al menos un dato.");
            button.closest("[data-auction-field-row]")?.remove();
          }));
          app.querySelectorAll("[data-auction-field-type]").forEach((select) => select.addEventListener("change", () => {
            const wrap = select.closest("[data-auction-field-row]")?.querySelector("[data-auction-options-wrap]");
            if (wrap) wrap.style.display = select.value === "select" ? "grid" : "none";
          }));
          app.querySelector("#auction-admin-form")?.addEventListener("submit", async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const fd = new FormData(form);
            const fields = Array.from(form.querySelectorAll("[data-auction-field-row]")).map((row) => ({
              key: String(row.querySelector("[data-auction-field-key]")?.value || "").trim().toLowerCase(),
              label: String(row.querySelector("[data-auction-field-label]")?.value || "").trim(),
              tipo: String(row.querySelector("[data-auction-field-type]")?.value || "text"),
              obligatorio: row.querySelector("[data-auction-field-required]")?.checked === true,
              opciones: String(row.querySelector("[data-auction-field-options]")?.value || "").split(",").map((x) => x.trim()).filter(Boolean),
            }));
            const localToIso = (value) => value ? new Date(String(value)).toISOString() : "";
            try {
              showLoader("Guardando subasta...");
              let videoUrl = String(state._auctionEditing?.video_url || "");
              let mediaType = String(state._auctionEditing?.media_tipo || "video");
              const videoFile = form.elements.namedItem("video_subasta")?.files?.[0];
              if (videoFile) {
                if (videoFile.size > 50 * 1024 * 1024) throw new Error("El archivo supera el límite de 50 MB.");
                if (!/^(image\/(jpeg|png)|video\/(mp4|webm|quicktime))$/.test(videoFile.type)) throw new Error("Elige una foto JPG/PNG o un video MP4/WebM/MOV.");
                mediaType = videoFile.type.startsWith("image/") ? "imagen" : "video";
                const fileData = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result || "")); reader.onerror = () => reject(new Error("No se pudo leer el archivo.")); reader.readAsDataURL(videoFile); });
                const uploaded = await send({ action: "client_auction_video_upload", fileData, fileName: videoFile.name });
                videoUrl = uploaded.url || "";
                mediaType = uploaded.media_tipo || mediaType;
              }
              await send({ action: "client_auction_save", auction: {
                id: String(fd.get("id") || ""), producto_id: String(fd.get("producto_id") || ""),
                titulo: String(fd.get("titulo") || "").trim(), descripcion: String(fd.get("descripcion") || "").trim(),
                informacion: String(fd.get("informacion") || "").trim(),
                precio_inicial: Number(fd.get("precio_inicial")), incremento_minimo: Number(fd.get("incremento_minimo")), cantidad_producto: Math.max(1, Number(fd.get("cantidad_producto") || 1)),
                moneda: String(fd.get("moneda") || "PEN"), estado: String(fd.get("estado") || "borrador"),
                fecha_inicio: localToIso(fd.get("fecha_inicio")), fecha_fin: localToIso(fd.get("fecha_fin")),
                campos_participacion: fields, video_url: videoUrl, media_tipo: mediaType,
              }});
              state._auctionEditing = null; state._auctionsLoaded = false; state._auctionsError = "";
              hideLoader(); await refreshAuctionAdmin(); await appAlert("Subasta guardada.");
            } catch (error) { hideLoader(); void appAlert(error.message || "No se pudo guardar la subasta."); }
          });
          app.querySelectorAll("[data-auction-edit]").forEach((button) => button.addEventListener("click", () => {
            state._auctionEditing = (state._auctions || []).find((x) => String(x.id) === button.dataset.auctionEdit) || null;
            if (body) body.innerHTML = accountTab("subastas");
            bindAccountForms();
          }));
          app.querySelectorAll("[data-auction-state]").forEach((button) => button.addEventListener("click", async () => {
            const status = button.dataset.auctionState;
            if (["cancelada", "finalizada"].includes(status) && !(await appConfirm(status === "cancelada" ? "¿Cancelar esta subasta? Se conservarán sus ofertas." : "¿Cerrar esta subasta ahora?"))) return;
            try {
              await send({ action: "client_auction_status", id: button.dataset.auctionId, estado: status });
              if (status === "finalizada") {
                const closedAuction=(state._auctions||[]).find((x)=>String(x.id)===String(button.dataset.auctionId));
                const linkedProduct=(state.account?.products||[]).find((p)=>String(p.id)===String(closedAuction?.producto_id));
                const hasWinner=(state._auctionOffers||[]).some((o)=>String(o.subasta_id)===String(button.dataset.auctionId));
                const isService=String(linkedProduct?.tipo||"").toLowerCase()==="servicio";
                if(hasWinner&&linkedProduct&&!isService){
                  try { const amount=Math.max(1,Number(closedAuction?.cantidad_producto||1)); const nextStock=Math.max(0,Number(linkedProduct.stock||0)-amount); await send({action:"client_product_upsert",product:{...linkedProduct,stock:nextStock}}); linkedProduct.stock=nextStock; }
                  catch (_) { await appAlert("La subasta se cerró, pero no se pudo descontar el stock. Revísalo en el catálogo."); }
                }
              }
              state._auctionsLoaded = false; state._auctionsError = ""; await refreshAuctionAdmin();
            } catch (error) { void appAlert(error.message || "No se pudo cambiar el estado."); }
          }));
          app.querySelectorAll("[data-auction-delete]").forEach((button) => button.addEventListener("click", async () => {
            if (!(await appConfirm("¿Eliminar este borrador? Esta acción no se puede deshacer."))) return;
            try {
              await send({ action: "client_auction_delete", id: button.dataset.auctionDelete });
              state._auctionsLoaded = false; state._auctionsError = ""; await refreshAuctionAdmin();
            } catch (error) { void appAlert(error.message || "No se pudo eliminar el borrador."); }
          }));
        }
        app.querySelector("#portrait-setting-form")?.addEventListener("submit", async (event) => {
          event.preventDefault();
          const form=event.currentTarget, clientRow=state.account?.client||{};
          let extra={}; try{const raw=String(clientRow.estilo_marco||"");if(raw.startsWith("{"))extra=JSON.parse(raw);}catch(_){}
          extra.force_portrait=!!form.querySelector('[name="force_portrait"]')?.checked;
          try{showLoader("Guardando orientación…");await send({action:"client_save",profile:{estilo_marco:JSON.stringify(extra)}});state.account=await send({action:"client_get"});hideLoader();render();}
          catch(error){hideLoader();void appAlert(error.message||"No se pudo guardar la orientación.");}
        });
        // --- Cambiar usuario y/o contraseña (Configuración; siempre activo) ---
        app.querySelector("#credentials-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const newUser = String(fd.get("newUser") || "").trim();
          const p1 = String(fd.get("newPassword") || "").trim();
          const p2 = String(fd.get("confirmPassword") || "").trim();

          if (!newUser) {
            return void appAlert("El usuario no puede quedar vacío.");
          }

          if (p1 || p2) {
            if (p1 !== p2) {
              return void appAlert("Las contraseñas no coinciden.");
            }
            if (p1.length < 4) {
              return void appAlert("La contraseña debe tener al menos 4 caracteres.");
            }
          }

          try {
            showLoader("Guardando cambios…");
            const res = await send({
              action: "client_change_credentials",
              newUser: newUser,
              newPassword: p1 || null,
            });

            if (res && res.ok) {
              if (state.account && state.account.client) {
                state.account.client.usuario = newUser;
              }
              hideLoader();
              await appAlert("Datos actualizados. Vuelve a iniciar sesión con tus nuevos datos.");
              try {
                sessionStorage.removeItem("wp_auth");
                state.auth = null;
                state.account = null;
                state.panel = null;
                state.adminSelected = null;
              } catch (_) {}
              window.location.reload();
            } else {
              throw new Error((res && res.error) || "No se pudo actualizar");
            }
          } catch (err) {
            hideLoader();
            void appAlert(err.message || "No se pudo actualizar.");
          }
        });

        // --- Contador de visitas (solo pestaña QR) ---
        if (state.accountTab === "qr") {
          void (async () => {
            try {
              const r = await send({ action: "visita_count" });
              const n = Number(r && r.total != null ? r.total : 0);
              state._visitasCount = n;
              if (state.account && state.account.client)
                state.account.client.visitas_total = n;
              const el = app.querySelector("#visitas-perfil-num");
              if (el) el.textContent = String(n);
            } catch (_) {}
          })();
        }

        app.querySelectorAll("[data-tabs-dir]").forEach((btn) => {
          btn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            const bar = app.querySelector("#account-tabs");
            if (!bar) return;
            const dir = Number(btn.getAttribute("data-tabs-dir") || 1);
            bar.scrollBy({ left: dir * 140, behavior: "smooth" });
          };
        });

        app.querySelectorAll("[data-account-tab]").forEach((btn) => {
          btn.onclick = () => {
            state.accountTab = btn.getAttribute("data-account-tab");
            state.extrasSub = "home";
            render();
          };
        });

        app.querySelector("#op-tipo")?.addEventListener("change", (ev) => {
          const v = ev.target.value;
          const carta = app.querySelector("#op-carta-block");
          const items = app.querySelector("#op-items-block");
          if (carta) carta.style.display = v === "carta" ? "" : "none";
          if (items) items.style.display = ["giras", "stats", "graficos"].includes(v) ? "" : "none";
        });
        app.querySelector("#op-item-add")?.addEventListener("click", () => {
          const box = app.querySelector("#op-items");
          if (!box) return;
          const art = document.createElement("article");
          art.className = "card";
          art.setAttribute("data-op-item", "");
          art.innerHTML = `<div class="field"><label>Título / evento</label><input data-op-it-titulo placeholder="Concierto Lima"></div>
            <div class="field"><label>Fecha</label><input data-op-it-fecha type="date"></div>
            <div class="field"><label>Hora</label><input data-op-it-hora placeholder="20:00"></div>
            <div class="field"><label>Lugar</label><input data-op-it-lugar placeholder="Arena, ciudad"></div>
            <div class="field"><label>Detalle</label><textarea data-op-it-detalle rows="2"></textarea></div>
            <div class="field"><label>Valor %</label><input data-op-it-valor></div>
            <div class="field"><label>Gráfico</label>
              <select data-op-it-estilo>
                <option value="barra">Barra</option>
                <option value="redondo">Circular</option>
                <option value="vertical">Vertical</option>
              </select>
            </div>
            <div class="field"><label>¿Entradas?</label>
              <select data-op-it-entrada>
                <option value="0">No</option>
                <option value="1">Sí — al carrito</option>
              </select>
            </div>
            <div class="field"><label>Producto carrito</label><input data-op-it-producto placeholder="Nombre producto"></div>
            <button type="button" class="action" data-op-item-remove>Quitar</button>`;
          box.appendChild(art);
          art.querySelector("[data-op-item-remove]").onclick = () => art.remove();
        });
        app.querySelectorAll("[data-op-item-remove]").forEach((b) => {
          b.onclick = () => b.closest("[data-op-item]")?.remove();
        });
        app.querySelector("[data-op-deactivate]")?.addEventListener("click", async () => {
          try {
            showLoader("Desactivando…");
            let prev = {};
            try {
              const raw = state.account?.client?.estilo_marco || "";
              if (String(raw).startsWith("{")) prev = JSON.parse(raw);
            } catch (_) {}
            if (prev.opcion_extra) prev.opcion_extra.activa = false;
            await send({
              action: "client_save",
              profile: {
                estilo_marco: JSON.stringify(prev),
                carta_diaria_activa: false,
              },
            });
            state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
            hideLoader();
            await appAlert("Opción desactivada del menú.");
            state.accountTab = "extras";
            render();
          } catch (e) {
            hideLoader();
            await appAlert(e.message || "Error");
          }
        });
        app.querySelector("#opcion-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          try {
            showLoader("Guardando opción…");
            let prev = {};
            try {
              const raw = state.account?.client?.estilo_marco || "";
              if (String(raw).startsWith("{")) prev = JSON.parse(raw);
            } catch (_) {}
            let imagen = String(fd.get("imagen") || "").trim();
            const imgFile = app.querySelector("[data-op-img-file]")?.files?.[0];
            if (imgFile) {
              const dataUrl = await readDataUrl(imgFile);
              const up = await send({
                action: "client_upload",
                kind: "producto",
                fileName: imgFile.name,
                fileData: dataUrl,
                productPhoto: true,
              });
              imagen = up.url || up.publicUrl || imagen;
            }
            let cartaFondo = String(fd.get("carta_fondo") || "").trim();
            const fondoFile = app.querySelector("[data-carta-fondo-file]")?.files?.[0];
            if (fondoFile) {
              const dataUrl = await readDataUrl(fondoFile);
              const up = await send({
                action: "client_upload",
                kind: "producto",
                fileName: fondoFile.name,
                fileData: dataUrl,
                productPhoto: true,
              });
              cartaFondo = up.url || up.publicUrl || cartaFondo;
            }
            const tipo = String(fd.get("tipo") || "texto");
            const items = [];
            app.querySelectorAll("[data-op-item]").forEach((row) => {
              const titulo = row.querySelector("[data-op-it-titulo]")?.value?.trim() || "";
              const detalle = row.querySelector("[data-op-it-detalle]")?.value?.trim() || "";
              const valor = row.querySelector("[data-op-it-valor]")?.value?.trim() || "";
              const estilo = row.querySelector("[data-op-it-estilo]")?.value || "barra";
              const fecha = row.querySelector("[data-op-it-fecha]")?.value?.trim() || "";
              const hora = row.querySelector("[data-op-it-hora]")?.value?.trim() || "";
              const lugar = row.querySelector("[data-op-it-lugar]")?.value?.trim() || "";
              const entrada = row.querySelector("[data-op-it-entrada]")?.value === "1";
              const producto = row.querySelector("[data-op-it-producto]")?.value?.trim() || "";
              if (titulo || detalle || valor || fecha || lugar)
                items.push({ titulo, detalle, valor, estilo, fecha, hora, lugar, entrada, producto });
            });
            const opcion_extra = {
              activa: true,
              tipo,
              boton: String(fd.get("boton") || "Extra").slice(0, 24),
              titulo: String(fd.get("titulo") || ""),
              texto: String(fd.get("texto") || ""),
              imagen,
              color: String(fd.get("color") || "#38bdf8"),
              size: Number(fd.get("size") || 16),
              glow: !!fd.get("glow"),
              // si es carta, no guardar items de giras/gráficos viejos
              items: tipo === "carta" ? [] : items,
              carta_texto: String(fd.get("carta_texto") || ""),
              carta_color: String(fd.get("carta_color") || o.carta_color || "#1a1a1a"),
              carta_glow: String(fd.get("carta_glow") || o.carta_glow || "#fbbf24"),
              carta_glow_on: !!fd.get("carta_glow_on"),
            };
            prev.opcion_extra = opcion_extra;
            const profile = {
              estilo_marco: JSON.stringify(prev),
            };
            if (tipo === "carta") {
              profile.carta_diaria_activa = true;
              profile.carta_diaria_texto = opcion_extra.carta_texto;
              profile.carta_diaria_fondo = cartaFondo;
              profile.carta_mensaje = String(fd.get("carta_mensaje") || "");
              prev.carta_diaria = true;
              prev.carta_texto = opcion_extra.carta_texto;
              prev.carta_fondo = cartaFondo;
              prev.carta_mensaje = profile.carta_mensaje;
              prev.carta_color = opcion_extra.carta_color;
              prev.carta_glow = opcion_extra.carta_glow;
              prev.carta_glow_on = opcion_extra.carta_glow_on;
              profile.estilo_marco = JSON.stringify(prev);
            } else {
              // no forzar carta si no es tipo carta
            }
            await send({ action: "client_save", profile });
            state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
            hideLoader();
            await appAlert("Opción guardada.");
            state.accountTab = "opcion";
            render();
          } catch (err) {
            hideLoader();
            await appAlert(err.message || "No se pudo guardar");
          }
        });

        // navegación mes / día
        app.querySelectorAll("[data-cal-nav]").forEach((btn) => {
          btn.onclick = () => {
            const dir = Number(btn.getAttribute("data-cal-nav") || 0);
            const ym = state.calMonth || "";
            const [y, m] = ym.split("-").map(Number);
            const dt = new Date(y, m - 1 + dir, 1);
            state.calMonth =
              dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0");
            state.calDayPick = null;
            const body = app.querySelector("#account-body");
            if (body) {
              body.innerHTML = accountTab("calendario");
              bindAccountForms();
            }
          };
        });
        app.querySelectorAll("[data-cal-pick]").forEach((btn) => {
          btn.onclick = () => {
            state.calDayPick = btn.getAttribute("data-cal-pick");
            const body = app.querySelector("#account-body");
            if (body) {
              body.innerHTML = accountTab("calendario");
              bindAccountForms();
            }
          };
        });
        app.querySelector("[data-day-apply]")?.addEventListener("click", async () => {
          const day = state.calDayPick;
          if (!day) return;
          try {
            showLoader("Guardando día…");
            let prev = {};
            try {
              const raw = state.account?.client?.estilo_marco || "";
              if (String(raw).startsWith("{")) prev = JSON.parse(raw);
            } catch (_) {}
            const ym = state.calMonth;
            prev.calendario_mes = prev.calendario_mes || {};
            prev.calendario_mes[ym] = prev.calendario_mes[ym] || {};
            const horasRaw = (app.querySelector("[data-day-horas]")?.value || "").trim();
            const horas = horasRaw
              ? horasRaw.split(/[,;]+/).map((x) => x.trim()).filter(Boolean)
              : [];
            prev.calendario_mes[ym][day] = {
              estado: app.querySelector("[data-day-estado]")?.value || "libre",
              horas,
              nota: (app.querySelector("[data-day-nota]")?.value || "").trim(),
            };
            prev.calendario_activo = true;
            await send({
              action: "client_save",
              profile: {
                estilo_marco: JSON.stringify(prev),
                calendario_activo: true,
              },
            });
            state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
            hideLoader();
            await appAlert("Día actualizado.");
            const body = app.querySelector("#account-body");
            if (body) {
              body.innerHTML = accountTab("calendario");
              bindAccountForms();
            }
          } catch (err) {
            hideLoader();
            await appAlert(err.message || "No se pudo guardar el día");
          }
        });
        app.querySelector("#calendario-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          try {
            showLoader("Guardando calendario…");
            const calendario = {};
            app.querySelectorAll("[data-cal-day]").forEach((row) => {
              const k = row.getAttribute("data-cal-day");
              calendario[k] = {
                abierto: !!row.querySelector("[data-cal-abierto]")?.checked,
                inicio: row.querySelector("[data-cal-inicio]")?.value || "09:00",
                fin: row.querySelector("[data-cal-fin]")?.value || "18:00",
                nota: (row.querySelector("[data-cal-nota]")?.value || "").trim(),
              };
            });
            let prev = {};
            try {
              const raw = state.account?.client?.estilo_marco || "";
              if (String(raw).startsWith("{")) prev = JSON.parse(raw);
            } catch (_) {}
            prev.calendario = calendario;
            prev.calendario_activo = true;
            // conserva calendario_mes ya guardado
            await send({ action: "client_save_calendario", calendario, calendario_mes: prev.calendario_mes || {} });
            await send({
              action: "client_save",
              profile: { estilo_marco: JSON.stringify(prev), calendario_activo: true },
            });
            state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
            hideLoader();
            await appAlert("Horario semanal y calendario guardados.");
          } catch (err) {
            hideLoader();
            await appAlert(err.message || "No se pudo guardar el calendario");
          }
        });

        // Carrito: añadir producto (delegación + id)
        
        app.querySelectorAll("[data-prod-mockup]").forEach((chk) => {
          const sync = () => {
            const box = chk.closest("[data-product-row]")?.querySelector("[data-mockup-box]");
            if (box) box.classList.toggle("hidden", !chk.checked);
          };
          chk.onchange = sync;
          sync();
        });

        const addProdBtn = app.querySelector("#add-product");
        if (addProdBtn) {
          addProdBtn.onclick = () => {
            const list = app.querySelector("#product-list");
            if (!list) {
              void appAlert("No se encontró la lista de productos.");
              return;
            }
            const maxP = 10 + Number(state.account?.client?.productos_extra_limite || 0);
            if (list.querySelectorAll("[data-product-row]").length >= maxP) {
              void appAlert("Límite de " + maxP + " productos. Solicita Productos adicionales en Adicionales.");
              return;
            }
            const n = list.querySelectorAll("[data-product-row]").length + 1;
            const card = document.createElement("article");
            card.className = "card";
            card.setAttribute("data-product-row", "");
            card.innerHTML = `<div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:10px"><div style="width:72px;height:72px;border-radius:12px;overflow:hidden;background:#0b1220;border:1px solid #fff2;flex-shrink:0"><img data-prod-preview src="" alt="" style="width:100%;height:100%;object-fit:cover;display:none"><div data-prod-placeholder style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:11px;opacity:.5">Sin foto</div></div><div style="flex:1"><div class="field" style="margin:0"><label>Foto</label><input data-prod-foto type="file" accept="image/*"><input type="hidden" data-prod-foto-url value=""></div></div></div><div class="field"><label>Nombre / descripción ${n}</label><input data-prod-name placeholder="Nombre del producto"></div><div class="field"><label>Opciones para elegir (máximo 10, una por línea)</label><textarea data-prod-options rows="4" maxlength="500" placeholder="Ej. Sabor vainilla&#10;Sabor chocolate"></textarea></div><div class="grid2"><div class="field"><label>Precio a la venta</label><input data-prod-price type="number" step="0.01" min="0"></div><div class="field"><label>Gasto operativo / precio compra (S/.)</label><input data-prod-cost type="number" step="0.01" min="0" placeholder="Costo"></div></div><div class="grid2"><div class="field"><label>Moneda</label><select data-prod-moneda><option value="PEN">Soles (S/.)</option><option value="USD">Dólares ($)</option><option value="EUR">Euros (€)</option></select></div><div class="field"><label>Stock</label><input data-prod-stock type="number" min="0"></div></div><label style="display:flex;gap:8px;align-items:center;margin:8px 0;font-size:13px;font-weight:700"><input type="checkbox" data-prod-mockup> Producto mockup (Canvas + plantillas)</label><div data-mockup-box class="hidden" style="border:1px dashed #ffffff33;border-radius:12px;padding:10px;margin-bottom:8px"><p style="font-size:11px;opacity:.85;margin:0 0 8px">Plantillas de polo</p><div class="grid2" style="margin-bottom:8px"><div class="field" style="margin:0"><label>Color 1</label><input data-mock-color placeholder="Negro"></div><div class="field" style="margin:0"><label>Plantilla</label><input data-mock-file type="file" accept="image/*"><input type="hidden" data-mock-foto-url value=""></div></div><div class="grid2" style="margin-bottom:8px"><div class="field" style="margin:0"><label>Color 2</label><input data-mock-color placeholder="Blanco"></div><div class="field" style="margin:0"><label>Plantilla</label><input data-mock-file type="file" accept="image/*"><input type="hidden" data-mock-foto-url value=""></div></div><div class="grid2" style="margin-bottom:8px"><div class="field" style="margin:0"><label>Color 3</label><input data-mock-color placeholder="Amarillo"></div><div class="field" style="margin:0"><label>Plantilla</label><input data-mock-file type="file" accept="image/*"><input type="hidden" data-mock-foto-url value=""></div></div></div><button type="button" class="action" data-remove-product style="width:100%">Quitar</button>`;
            list.appendChild(card);
            card.querySelector("[data-remove-product]").onclick = () => card.remove();
            card.querySelector("[data-prod-foto]").onchange = () => {
              const file = card.querySelector("[data-prod-foto]").files?.[0];
              if (!file) return;
              const url = URL.createObjectURL(file);
              const img = card.querySelector("[data-prod-preview]");
              const ph = card.querySelector("[data-prod-placeholder]");
              if (img) { img.src = url; img.style.display = "block"; }
              if (ph) ph.style.display = "none";
            };
            const mchk = card.querySelector("[data-prod-mockup]");
            if (mchk) {
              mchk.onchange = () => {
                card.querySelector("[data-mockup-box]")?.classList.toggle("hidden", !mchk.checked);
              };
            }
            card.scrollIntoView({ behavior: "smooth", block: "nearest" });
          };
        }

        // Admin: ver cliente
        
        app.querySelector("[data-admin-back]")?.addEventListener("click", () => {
          state.adminSelected = null;
          state.adminPagoId = null;
          render();
        });
        app.querySelector("[data-admin-copy-link]")?.addEventListener("click", async (e) => {
          const t = e.currentTarget.getAttribute("data-admin-copy-link") || "";
          try {
            await navigator.clipboard.writeText(t);
            await appAlert("Enlace copiado");
          } catch (_) {
            await appAlert(t);
          }
        });
        app.querySelector("[data-admin-qr]")?.addEventListener("click", async (e) => {
          const code = e.currentTarget.getAttribute("data-admin-qr");
          const link = publicProfileUrl(code);
          const qrUrl = "https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" + encodeURIComponent(link);
          const a = document.createElement("a");
          a.href = qrUrl;
          a.download = "qr-" + code + ".png";
          a.target = "_blank";
          a.click();
        });
        app.querySelectorAll("[data-admin-delete-user]").forEach((btn) => {
          btn.onclick = async (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            const code = btn.getAttribute("data-admin-delete-user");
            if (!code) {
              await appAlert("Sin código de cliente");
              return;
            }
            const ok = await appConfirm(
              "¿Borrar DEFINITIVAMENTE la cuenta " + code + "? Se eliminarán fotos, videos, vouchers y todos sus datos.",
            );
            if (!ok) return;
            try {
              showLoader("Borrando cuenta…");
              const ctrl = new AbortController();
              const timer = setTimeout(() => ctrl.abort(), 20000);
              let res;
              try {
                res = await fetch(EDGE_FUNCTION_URL, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  signal: ctrl.signal,
                  body: JSON.stringify({
                    action: "admin_delete_client",
                    codigoCliente: code,
                    codigo_cliente: code,
                    role: "admin",
                    session: state.auth?.session || state.auth?.token || "",
                    token: state.auth?.token || state.auth?.session || "",
                  }),
                });
              } finally {
                clearTimeout(timer);
              }
              const data = await res.json().catch(() => ({}));
              if (!res.ok || data.error) throw new Error(data.error || "Error al borrar");
              state.adminSelected = null;
              try {
                state.account = await send({ action: "admin_get", role: "admin" });
              } catch (_) {}
              hideLoader();
              await appAlert("Cuenta eliminada correctamente");
              render();
            } catch (err) {
              hideLoader();
              const msg =
                err && err.name === "AbortError"
                  ? "Tiempo de espera agotado. Redespliega el Edge e inténtalo de nuevo."
                  : (err.message || "No se pudo borrar la cuenta");
              await appAlert(msg);
            }
          };
        });

        const searchInp = app.querySelector("#admin-client-search");
        if (searchInp) {
          searchInp.oninput = () => {
            state.adminSearch = searchInp.value || "";
            // re-render list only would be ideal; full render ok
            const pos = searchInp.selectionStart;
            render();
            const again = app.querySelector("#admin-client-search");
            if (again) {
              again.focus();
              try { again.setSelectionRange(pos, pos); } catch (_) {}
            }
          };
        }
        app.querySelectorAll("[data-admin-detail]").forEach((btn) => {
          btn.onclick = () => {
            state.adminSelected = btn.getAttribute("data-admin-detail");
            state.adminPagoId = null;
            render();
          };
        });
        app.querySelectorAll("[data-admin-pago]").forEach((btn) => {
          btn.onclick = () => {
            state.adminPagoId = btn.getAttribute("data-admin-pago");
            render();
          };
        });
        app.querySelector("[data-admin-pago-back]")?.addEventListener("click", () => {
          state.adminPagoId = null;
          render();
        });
        // Switches cuenta / servicios
        app.querySelectorAll("[data-sw-activate]").forEach((inp) => {
          inp.onchange = async () => {
            try {
              showLoader("Actualizando cuenta…");
              await send({
                action: "admin_activate",
                codigoCliente: inp.getAttribute("data-sw-activate"),
                active: inp.checked,
              });
              state.account = await send({ action: "admin_get" });
              hideLoader();
              render();
            } catch (e) {
              hideLoader();
              await appAlert(e.message);
              render();
            }
          };
        });
        app.querySelectorAll("[data-sw-extra]").forEach((inp) => {
          inp.onchange = async () => {
            const code = inp.getAttribute("data-sw-extra");
            const type = inp.getAttribute("data-extra-type");
            try {
              showLoader(inp.checked ? "Activando…" : "Actualizando…");
              if (inp.checked) {
                await send({ action: "admin_approve_extra", codigoCliente: code, type });
              } else {
                // desactivar: modalidad PRECONFIGURADA o flags off
                if (type === "IA") {
                  await send({ action: "admin_approve_extra", codigoCliente: code, type: "OFF_IA" });
                } else if (type === "CARRITO") {
                  await send({ action: "admin_approve_extra", codigoCliente: code, type: "OFF_CARRITO" });
                } else if (type === "CARTA_DIARIA") {
                  await send({ action: "admin_approve_extra", codigoCliente: code, type: "OFF_CARTA" });
                }
              }
              state.account = await send({ action: "admin_get" });
              hideLoader();
              render();
            } catch (e) {
              hideLoader();
              await appAlert(e.message);
              render();
            }
          };
        });
        app.querySelectorAll("[data-delete-pago]").forEach((button) =>
          button.addEventListener("click", async () => {
            if (!confirm("¿Borrar este voucher?")) return;
            try {
              showLoader("Borrando…");
              await send({
                action: "admin_delete_pago",
                id: button.dataset.deletePago || button.getAttribute("data-delete-pago"),
                codigoCliente: button.dataset.pagoCodigo || button.getAttribute("data-pago-codigo"),
                url: button.dataset.pagoUrl || button.getAttribute("data-pago-url") || "",
              });
              state.account = await send({ action: "admin_get" });
              hideLoader();
              await appAlert("Voucher eliminado.");
              render();
            } catch (error) {
              hideLoader();
              await appAlert(error.message);
            }
          }),
        );
        app.querySelectorAll("[data-request-service], [data-retry-service]").forEach((btn) => {
          btn.onclick = async () => {
            const tipo = btn.getAttribute("data-request-service") || btn.getAttribute("data-retry-service");
            const sel = app.querySelector('[data-svc-meses="' + tipo + '"]');
            const fileInp = app.querySelector('[data-svc-file="' + tipo + '"]');
            const meses = tipo === "VIDEO_CREATIVO" ? 0 : (Number(sel?.value || 3) || 3);
            const opt = sel?.selectedOptions?.[0];
            let monto = Number(
              (opt && opt.getAttribute("data-monto")) ||
              sel?.getAttribute("data-monto") ||
              0
            );
            if (tipo === "VIDEO_CREATIVO" && !monto) {
              const plans = state.account?.plans || [];
              const tipoPerfil = state.account?.client?.tipo_perfil || "CV";
              monto = (typeof planPrice === "function" ? planPrice(plans, tipoPerfil, "precio_video_creativo") : 20) || 20;
            }
            const file = fileInp?.files?.[0];
            if (!file) {
              await appAlert("Sube el voucher/comprobante del monto indicado (S/. " + monto + ").");
              return;
            }
            const foto1Inp = app.querySelector('[data-svc-foto1="' + tipo + '"]');
            const foto2Inp = app.querySelector('[data-svc-foto2="' + tipo + '"]');
            const msgInp = app.querySelector('[data-svc-msg="' + tipo + '"]');
            if (tipo === "VIDEO_CREATIVO" && !foto1Inp?.files?.[0]) {
              await appAlert("Sube al menos la Foto 1 principal para el video creativo.");
              return;
            }
            try {
              showLoader("Enviando solicitud…");
              const uploadFile = async (f, kind) => {
                const dataUrl = await readDataUrl(f);
                let up;
                try {
                  up = await send({
                    action: "client_upload",
                    kind: kind || "voucher",
                    fileName: f.name,
                    fileData: dataUrl,
                    productPhoto: kind === "producto",
                  });
                } catch (_) {
                  up = await send({
                    action: "upload_receipt",
                    fileName: f.name,
                    fileData: dataUrl,
                  });
                }
                return up.url || up.publicUrl || "";
              };
              let foto1Url = "";
              let foto2Url = "";
              if (tipo === "VIDEO_CREATIVO") {
                if (foto1Inp?.files?.[0]) {
                  foto1Url = await uploadFile(foto1Inp.files[0], "producto");
                }
                if (foto2Inp?.files?.[0]) {
                  foto2Url = await uploadFile(foto2Inp.files[0], "producto");
                }
              }
              const mensaje = (msgInp?.value || "").trim();
              const receiptUrl = await uploadFile(file, "voucher");
              if (!receiptUrl) throw new Error("No se pudo subir el voucher. Intenta otra imagen o PDF.");
              const notasParts = [
                "Solicitud " + tipo + (meses ? " " + meses + "m" : " pago único") + " S/." + monto,
              ];
              if (foto1Url) notasParts.push("foto1:" + foto1Url);
              if (foto2Url) notasParts.push("foto2:" + foto2Url);
              if (mensaje) {
                try {
                  notasParts.push("msgb64:" + btoa(unescape(encodeURIComponent(mensaje))));
                } catch (_) {
                  notasParts.push("msg:" + mensaje.replace(/\|/g, "/").slice(0, 400));
                }
              }
              await send({
                action: "request_extra",
                type: tipo,
                meses,
                monto,
                prorrateo: tipo !== "VIDEO_CREATIVO",
                receiptUrl,
                comprobanteUrl: receiptUrl,
                foto1Url,
                foto2Url,
                mensaje,
                notas: notasParts.join(" | "),
              });
              state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
              hideLoader();
              await appAlert("Solicitud enviada por S/. " + monto + ". El admin revisará el voucher.");
              state.accountTab = "extras";
              render();
            } catch (e) {
              hideLoader();
              await appAlert(e.message);
            }
          };
        });
        
        app.querySelector("[data-deactivate-carta]")?.addEventListener("click", async () => {
          try {
            showLoader("Desactivando…");
            await send({
              action: "client_save",
              profile: { carta_diaria_activa: false, carta_diaria_texto: state.account?.client?.carta_diaria_texto || "" },
            });
            // también limpia flag en estilo_marco
            const c = state.account?.client || {};
            let extra = {};
            try { if (String(c.estilo_marco||"").startsWith("{")) extra = JSON.parse(c.estilo_marco); } catch (_) {}
            extra.carta_diaria = false;
            await send({ action: "client_save", profile: { estilo_marco: JSON.stringify(extra), carta_diaria_activa: false } });
            state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
            if (state.account?.client) state.account.client.carta_diaria_activa = false;
            hideLoader();
            await appAlert("Carta diaria desactivada.");
            state.accountTab = "extras";
            render();
          } catch (e) {
            hideLoader();
            await appAlert(e.message);
          }
        });

        app.querySelectorAll("[data-activate-free]").forEach((btn) => {
          btn.onclick = async () => {
            const type = (btn.getAttribute("data-activate-free") || "CARTA_DIARIA").toUpperCase();
            try {
              showLoader("Activando…");
              let prev = {};
              try {
                const raw = state.account?.client?.estilo_marco || "";
                if (String(raw).startsWith("{")) prev = JSON.parse(raw);
              } catch (_) {}
              const profile = {};
              if (type === "CARTA_DIARIA") {
                profile.carta_diaria_activa = true;
                prev.carta_diaria = true;
                profile.estilo_marco = JSON.stringify(prev);
              } else if (type === "CALENDARIO") {
                profile.calendario_activo = true;
                prev.calendario_activo = true;
                if (!prev.calendario) {
                  prev.calendario = {};
                  ["0","1","2","3","4","5","6"].forEach((d) => {
                    prev.calendario[d] = { abierto: d !== "0", inicio: "09:00", fin: "18:00", nota: "" };
                  });
                }
                profile.estilo_marco = JSON.stringify(prev);
              } else if (type === "VALORACIONES") {
                profile.valoraciones_activo = true;
                prev.valoraciones_activo = true;
                profile.estilo_marco = JSON.stringify(prev);
              } else if (type === "OPCION_EXTRA") {
                prev.opcion_extra = prev.opcion_extra || {
                  activa: true,
                  tipo: "texto",
                  boton: "Extra",
                  titulo: "",
                  texto: "",
                  color: "#38bdf8",
                  size: 16,
                  glow: true,
                  items: [],
                };
                prev.opcion_extra.activa = true;
                profile.estilo_marco = JSON.stringify(prev);
              }
              await send({ action: "client_save", profile });
              state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
              hideLoader();
              const go =
                type === "CARTA_DIARIA" ? "carta" :
                type === "CALENDARIO" ? "calendario" :
                type === "VALORACIONES" ? "valoraciones" :
                type === "OPCION_EXTRA" ? "opcion" : "extras";
              await appAlert("Servicio activado.");
              state.accountTab = go;
              render();
            } catch (e) {
              hideLoader();
              await appAlert(e.message || "No se pudo activar. Ejecuta el SQL de calendario/valoraciones en Supabase.");
            }
          };
        });

        app.querySelectorAll("[data-deactivate-free]").forEach((btn) => {
          btn.onclick = async () => {
            const type = (btn.getAttribute("data-deactivate-free") || "").toUpperCase();
            try {
              showLoader("Desactivando…");
              let prev = {};
              try {
                const raw = state.account?.client?.estilo_marco || "";
                if (String(raw).startsWith("{")) prev = JSON.parse(raw);
              } catch (_) {}
              const profile = {};
              if (type === "CALENDARIO") {
                profile.calendario_activo = false;
                prev.calendario_activo = false;
              } else if (type === "VALORACIONES") {
                profile.valoraciones_activo = false;
                prev.valoraciones_activo = false;
              } else if (type === "OPCION_EXTRA") {
                if (prev.opcion_extra) prev.opcion_extra.activa = false;
                profile.carta_diaria_activa = false;
              }
              profile.estilo_marco = JSON.stringify(prev);
              await send({ action: "client_save", profile });
              state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
              hideLoader();
              await appAlert("Servicio desactivado del menú (puedes volver a activarlo gratis).");
              state.accountTab = "extras";
              render();
            } catch (e) {
              hideLoader();
              await appAlert(e.message || "No se pudo desactivar");
            }
          };
        });

        app.querySelector("#exp-add-row")?.addEventListener("click", () => {
          const list = app.querySelector("#exp-edit-list");
          if (!list) return;
          const card = document.createElement("div");
          card.className = "card";
          card.setAttribute("data-exp-edit-row", "");
          card.innerHTML = `<div class="field"><label>Título</label><input data-exp-titulo placeholder="Ej: Asistente administrativo"></div><div class="field"><label>Detalle / experiencia</label><textarea data-exp-detalle rows="2" placeholder="Describe lo que hiciste…"></textarea></div><button type="button" class="action" data-remove-exp-row>Quitar</button>`;
          list.appendChild(card);
          card.querySelector("[data-remove-exp-row]").onclick = () => card.remove();
        });
        app.querySelectorAll("[data-remove-exp-row]").forEach((btn) => {
          btn.onclick = () => btn.closest("[data-exp-edit-row]")?.remove();
        });

        app.querySelector("#study-add-row")?.addEventListener("click", () => {
          const list = app.querySelector("#study-edit-list");
          if (!list) return;
          const card = document.createElement("div");
          card.className = "card";
          card.setAttribute("data-study-edit-row", "");
          card.style.marginBottom = "10px";
          card.style.padding = "12px";
          const opts = ["Carrera", "Curso", "Diploma", "Certificación", "Técnico", "Maestría", "Doctorado", "Otro"]
            .map((tp) => `<option value="${tp}">${tp}</option>`)
            .join("");
          card.innerHTML = `<div class="field"><label>Tipo</label><select data-study-tipo>${opts}</select></div>
            <div class="field"><label>Carrera / curso / programa</label><input data-study-titulo placeholder="Ej: Computación e Informática"></div>
            <div class="field"><label>Institución / centro</label><input data-study-institucion placeholder="Ej: Instituto CESCA · Lima"></div>
            <div class="grid2">
              <div class="field"><label>Inicio</label><input data-study-inicio type="month"></div>
              <div class="field"><label>Fin / conclusión</label><input data-study-fin type="month"></div>
            </div>
            <div class="field"><label>Detalle (opcional)</label><textarea data-study-detalle rows="2" placeholder="Mención, especialidad, logros…"></textarea></div>
            <button type="button" class="action" data-remove-study-row>Quitar</button>`;
          list.appendChild(card);
          card.querySelector("[data-remove-study-row]").onclick = () => card.remove();
        });
        app.querySelectorAll("[data-remove-study-row]").forEach((btn) => {
          btn.onclick = () => btn.closest("[data-study-edit-row]")?.remove();
        });


        // Estudios / experiencia: agregar y quitar
        app.querySelectorAll("[data-add-entry]").forEach((button) => {
          button.onclick = () => {
            const key = button.dataset.addEntry;
            const label = button.dataset.entryLabel || "Ítem";
            const box = app.querySelector(`[data-list-box="${key}"]`);
            if (!box) return;
            const row = document.createElement("div");
            row.className = "grid2";
            row.innerHTML = `<input data-list-input="${key}" placeholder="${esc(label)}"><button type="button" class="action" data-remove-entry>Quitar</button>`;
            box.appendChild(row);
            row.querySelector("[data-remove-entry]").onclick = () => {
              if (box.querySelectorAll("[data-list-input]").length > 1) row.remove();
              else {
                const inp = row.querySelector("input");
                if (inp) inp.value = "";
              }
            };
          };
        });
        app.querySelectorAll("[data-remove-entry]").forEach((button) => {
          button.onclick = () => {
            const row = button.closest(".grid2") || button.parentElement;
            const box = button.closest("[data-list-box]");
            if (!box || !row) return;
            const count = box.querySelectorAll("[data-list-input]").length;
            if (count > 1) row.remove();
            else {
              const inp = row.querySelector("input");
              if (inp) inp.value = "";
            }
          };
        });

        const avatarForm = app.querySelector("#ia-form");
        const avatarModeSelect = avatarForm?.querySelector("#ia-avatar-type");
        const avatarStatus = avatarForm?.querySelector("#avatar-upload-status");
        const refreshAvatarMode = () => {
          const mode = avatarModeSelect?.value || "frames";
          avatarForm?.querySelectorAll("[data-avatar-mode-group]").forEach((group) => {
            group.style.display = group.dataset.avatarModeGroup === mode ? "" : "none";
          });
        };
        avatarModeSelect?.addEventListener("change", refreshAvatarMode);
        refreshAvatarMode();

        const avatarFramesButton = avatarForm?.querySelector("#btn-upload-avatar");
        avatarFramesButton?.addEventListener("click", async () => {
          const input = avatarForm.querySelector("#avatar-files");
          const files = Array.from(input?.files || []);
          const expected = ["neutral","respuesta_no","respuesta_si","vocal_a","vocal_e","vocal_i","vocal_o","vocal_u","vocal2_a","vocal2_e","vocal2_i","vocal2_o","vocal2_u"];
          const byName = new Map(files.map((file) => [file.name.replace(/\.(jpe?g)$/i, "").toLowerCase(), file]));
          const missing = expected.filter((name) => !byName.has(name));
          const extras = [...byName.keys()].filter((name) => !expected.includes(name));
          if (files.length !== 13 || missing.length || extras.length) {
            if (avatarStatus) avatarStatus.textContent = "Selecciona exactamente los 13 JPG indicados, con esos nombres.";
            return;
          }
          const original = avatarFramesButton.textContent;
          avatarFramesButton.disabled = true;
          try {
            for (let i = 0; i < expected.length; i++) {
              const name = expected[i];
              const file = byName.get(name);
              if (!file || !/\.jpe?g$/i.test(file.name)) throw new Error(`El archivo ${name} debe ser JPG.`);
              if (avatarStatus) avatarStatus.textContent = `Subiendo ${i + 1} de 13: ${file.name}`;
              avatarFramesButton.textContent = `Cargando ${i + 1}/13…`;
              const dataUrl = await readDataUrl(file);
              await send({ action: "avatar_upload_frame", filename: `${name}.jpg`, dataUrl });
            }
            await send({ action: "avatar_mark_ready" });
            const current = await send({ action: "client_get" });
            const row = current?.client || {};
            let extra = {};
            try { if (String(row.estilo_marco || "").startsWith("{")) extra = JSON.parse(row.estilo_marco); } catch (_) {}
            extra.avatar_type = "frames";
            extra.avatar_ready = true;
            delete extra.avatar_static_url;
            await send({ action: "client_save", profile: { estilo_marco: JSON.stringify(extra) } });
            state.account = await send({ action: "client_get" });
            if (avatarStatus) avatarStatus.textContent = "✓ Avatar animado cargado y listo (13 imágenes).";
            render();
          } catch (error) {
            if (avatarStatus) avatarStatus.textContent = error.message || "No se pudo cargar el avatar.";
            await appAlert(error.message || "No se pudo cargar el avatar.");
          } finally {
            avatarFramesButton.disabled = false;
            avatarFramesButton.textContent = original;
          }
        });

        const clearAvatarButton = avatarForm?.querySelector("#btn-clear-avatar");
        clearAvatarButton?.addEventListener("click", async () => {
          const original = clearAvatarButton.textContent;
          clearAvatarButton.disabled = true;
          clearAvatarButton.textContent = "Limpiando…";
          clearAvatarButton.style.background = "#dc2626";
          try {
            await send({ action: "avatar_clear" });
            const current = await send({ action: "client_get" });
            const row = current?.client || {};
            let extra = {};
            try { if (String(row.estilo_marco || "").startsWith("{")) extra = JSON.parse(row.estilo_marco); } catch (_) {}
            delete extra.avatar_static_url;
            extra.avatar_type = "frames";
            extra.avatar_ready = false;
            extra.avatar_show = false;
            await send({ action: "client_save", profile: { estilo_marco: JSON.stringify(extra) } });
            state.account = await send({ action: "client_get" });
            if (avatarStatus) avatarStatus.textContent = "Avatares e imagen fija eliminados del storage.";
            render();
          } catch (error) {
            if (avatarStatus) avatarStatus.textContent = error.message || "No se pudieron limpiar los avatares.";
            await appAlert(error.message || "No se pudieron limpiar los avatares.");
          } finally {
            clearAvatarButton.disabled = false;
            clearAvatarButton.textContent = original;
            clearAvatarButton.style.background = "#7f1d1d";
          }
        });

        const staticAvatarButton = avatarForm?.querySelector("#btn-upload-static-avatar");
        staticAvatarButton?.addEventListener("click", async () => {
          const file = avatarForm.querySelector("#avatar-static-file")?.files?.[0];
          if (!file) { if (avatarStatus) avatarStatus.textContent = "Selecciona una imagen JPG."; return; }
          if (file.type !== "image/jpeg" && !/\.jpe?g$/i.test(file.name)) {
            if (avatarStatus) avatarStatus.textContent = "El archivo debe ser una imagen JPG.";
            return;
          }
          const original = staticAvatarButton.textContent;
          staticAvatarButton.disabled = true;
          staticAvatarButton.textContent = "Subiendo imagen…";
          try {
            const dataUrl = await readDataUrl(file);
            const uploaded = await send({ action: "avatar_upload_frame", filename: "avatar_estatico.jpg", dataUrl });
            const urlInput = avatarForm.querySelector("#avatar-static-url");
            urlInput.value = uploaded.url || "";
            avatarModeSelect.value = "imagen";
            refreshAvatarMode();
            if (avatarStatus) avatarStatus.textContent = "✓ Imagen JPG subida. Pulsa Guardar IA para aplicarla.";
          } catch (error) {
            if (avatarStatus) avatarStatus.textContent = error.message || "No se pudo subir la imagen JPG.";
            await appAlert(error.message || "No se pudo subir la imagen JPG.");
          } finally {
            staticAvatarButton.disabled = false;
            staticAvatarButton.textContent = original;
          }
        });

        app.querySelector("#ia-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fd = new FormData(form);
          try {
            showLoader("Guardando IA…");
            const prompt = String(fd.get("prompt") || "");
            const knowledge = String(fd.get("knowledge") || "");
            const personalidad = String(fd.get("personalidad") || "profesional");
            const iaFuentes = { productos: form.elements.ia_fuente_productos.checked, subastas: form.elements.ia_fuente_subastas.checked, informacion: form.elements.ia_fuente_informacion.checked };
            let ia_voz = String(fd.get("ia_voz") || "mujer");
            if (form.querySelector('[name="ia_sin_voz"]') && form.querySelector('[name="ia_sin_voz"]').checked) {
              ia_voz = "silencio";
            }
            const bandVal = String(fd.get("chat_band_bg") || form.querySelector('[name="chat_band_bg"]')?.value || "").trim();
            const bandTxtVal = String(fd.get("chat_band_text") || form.querySelector('[name="chat_band_text"]')?.value || "").trim();
            const bandSubVal = String(fd.get("chat_band_sub") || form.querySelector('[name="chat_band_sub"]')?.value || "").trim();
            const bandSizeVal = String(fd.get("chat_band_size") || form.querySelector('[name="chat_band_size"]')?.value || "").trim();
            const bandBorderVal = String(fd.get("chat_band_border") || form.querySelector('[name="chat_band_border"]')?.value || "").trim();
            const bandBorderWVal = String(fd.get("chat_band_border_w") || form.querySelector('[name="chat_band_border_w"]')?.value || "0").trim();
            const bandTitleVal = String(fd.get("chat_band_title") || form.querySelector('[name="chat_band_title"]')?.value || "Productos").trim() || "Productos";
            const bandTitleColorVal = String(fd.get("chat_band_title_color") || form.querySelector('[name="chat_band_title_color"]')?.value || "#ffffff").trim();
            const bandOpacityVal = String(fd.get("chat_band_opacity") || form.querySelector('[name="chat_band_opacity"]')?.value || "0.92").trim();
            const bandRadiusVal = String(fd.get("chat_band_radius") || form.querySelector('[name="chat_band_radius"]')?.value || "0").trim();
            const bandStyleVal = String(fd.get("chat_band_style") || form.querySelector('[name="chat_band_style"]')?.value || "solid").trim();
            const inputBgVal = String(fd.get("chat_input_bg") || form.querySelector('[name="chat_input_bg"]')?.value || "").trim();
            const iaSaludoOn = !!(form.querySelector('[name="ia_saludo"]') && form.querySelector('[name="ia_saludo"]').checked);
            await send({
              action: "client_save_questions",
              mode: "IA",
              prompt,
              knowledge,
              personalidad,
              questions: [],
            });
            let prev = {};
            try {
              const raw = state.account?.client?.estilo_marco || "";
              if (String(raw).startsWith("{")) prev = JSON.parse(raw);
            } catch (_) {
              prev = {};
            }
            if (bandVal) prev.chat_band_bg = bandVal;
            if (bandTxtVal) prev.chat_band_text = bandTxtVal;
            if (bandSubVal) prev.chat_band_sub = bandSubVal;
            if (bandSizeVal) prev.chat_band_size = bandSizeVal;
            if (bandBorderVal) prev.chat_band_border = bandBorderVal;
            prev.chat_band_border_w = bandBorderWVal || "0";
            prev.chat_band_title = bandTitleVal;
            prev.chat_band_title_color = bandTitleColorVal;
            prev.chat_band_opacity = bandOpacityVal;
            prev.chat_band_radius = bandRadiusVal;
            prev.chat_band_style = bandStyleVal;
            if (inputBgVal) prev.chat_input_bg = inputBgVal;
            prev.ia_saludo = iaSaludoOn;
            prev.avatar_show = !!(form.querySelector('[name="avatar_show"]') && form.querySelector('[name="avatar_show"]').checked);
            prev.avatar_type = String(form.querySelector("#ia-avatar-type")?.value || "frames");
            prev.avatar_static_url = String(form.querySelector("#avatar-static-url")?.value || "").trim();
            if (prev.avatar_type === "imagen") {
              prev.avatar_ready = !!prev.avatar_static_url;
              delete prev.avatar_base;
            }
            prev.ia_avatar_modo = String(fd.get("ia_avatar_modo") || "modo1");
            prev.ia_sin_voz = ia_voz === "silencio";
            prev.ia_voz = ia_voz;
            prev.ia_prompt = prompt;
            prev.ia_conocimiento = knowledge;
            prev.ia_personalidad = personalidad;
            prev.ia_fuentes = iaFuentes;
            prev.ia_voz = ia_voz;
            try {
              await send({
                action: "preferencias_save",
                preferencias: {
                  chat_band_bg: bandVal || null,
                  chat_band_text: bandTxtVal || null,
                  chat_input_bg: inputBgVal || null,
                },
              });
            } catch (ePref) {
              console.warn("preferencias_save", ePref);
            }
            await send({
              action: "client_save",
              profile: {
                estilo_marco: JSON.stringify(prev),
                ia_prompt: prompt,
                ia_conocimiento: knowledge,
                ia_personalidad: personalidad,
              },
            });
            if (state.account && state.account.client) {
              state.account.client.estilo_marco = JSON.stringify(prev);
              state.account.client.ia_voz = ia_voz;
            }
            state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
            if (state.account) {
              state.account.ai = state.account.ai || {};
              state.account.ai.prompt = prompt;
              state.account.ai.conocimiento = knowledge;
              state.account.ai.personalidad = personalidad;
              state.account.client.ia_fuentes = iaFuentes;
              if (state.account.client) {
                state.account.client.ia_personalidad = personalidad;
                // mantener colores aunque client_get no los devuelva en columnas
                try {
                  let em = {};
                  if (String(state.account.client.estilo_marco || "").startsWith("{"))
                    em = JSON.parse(state.account.client.estilo_marco);
                  if (bandVal) em.chat_band_bg = bandVal;
                  if (bandTxtVal) em.chat_band_text = bandTxtVal;
                  if (bandSubVal) em.chat_band_sub = bandSubVal;
                  if (bandSizeVal) em.chat_band_size = bandSizeVal;
                  if (bandBorderVal) em.chat_band_border = bandBorderVal;
                  em.chat_band_border_w = bandBorderWVal || "0";
                  em.chat_band_title = bandTitleVal;
                  em.chat_band_title_color = bandTitleColorVal;
                  em.chat_band_opacity = bandOpacityVal;
                  em.chat_band_radius = bandRadiusVal;
                  em.chat_band_style = bandStyleVal;
                  if (inputBgVal) em.chat_input_bg = inputBgVal;
                  em.ia_saludo = iaSaludoOn;
                  state.account.client.estilo_marco = JSON.stringify(em);
                } catch (_) {}
              }
            }
            hideLoader();
            await appAlert("IA y colores de franja guardados.");
            const body = app.querySelector("#account-body");
            if (body && state.accountTab === "ia") {
              body.innerHTML = accountTab("ia");
              bindAccountForms();
            }
          } catch (error) {
            hideLoader();
            void appAlert(error.message || String(error));
          }
        });
                app.querySelectorAll("[data-remove-product]").forEach((b) => {
          b.onclick = () => b.closest("[data-product-row]")?.remove();
        });
        
        app.querySelector("#config-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          try {
            showLoader("Guardando…");
            const pausa_modo = String(fd.get("pausa_modo") || "foto_video");
            let pausa_url = String(fd.get("pausa_url") || "").trim();
            if (pausa_url && !/^https?:\/\//i.test(pausa_url))
              pausa_url = "https://" + pausa_url.replace(/^\/+/, "");
            // Si elige QR dinámico con URL, activar pausa automáticamente
            let pausa_activa = fd.get("pausa_activa") === "1";
            if (pausa_modo === "redirigir" && pausa_url) pausa_activa = true;
            let prevExtra = {};
            try {
              const raw = state.account?.client?.estilo_marco || "";
              if (String(raw).startsWith("{")) prevExtra = JSON.parse(raw);
            } catch (_) {}
            prevExtra.pausa_activa = pausa_activa;
            prevExtra.pausa_modo = pausa_modo;
            prevExtra.pausa_texto = String(fd.get("pausa_texto") || "");
            prevExtra.pausa_url = pausa_url;
            await send({
              action: "client_save",
              profile: {
                pausa_activa,
                pausa_modo,
                pausa_texto: String(fd.get("pausa_texto") || ""),
                pausa_url,
                ocultar_datos: fd.get("ocultar_datos") === "1",
                estilo_marco: JSON.stringify(prevExtra),
              },
            });
            state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
            hideLoader();
            await appAlert("Configuración guardada.");
            render();
          } catch (err) {
            hideLoader();
            await appAlert(err.message);
          }
        });
        app.querySelector("#tipo-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const ok = await appConfirm("Se borrarán los datos del perfil actual. ¿Continuar?");
          if (!ok) return;
          try {
            showLoader("Cambiando tipo…");
            await send({ action: "client_change_tipo", tipo_perfil: fd.get("tipo_perfil") });
            state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
            hideLoader();
            await appAlert("Tipo cambiado. Vuelve a completar tu perfil.");
            state.accountTab = "info";
            render();
          } catch (err) {
            hideLoader();
            await appAlert(err.message);
          }
        });
        app.querySelector("#delete-self-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          e.stopPropagation();
          const fd = new FormData(e.currentTarget);
          const conf = String(fd.get("confirm") || "").trim().toUpperCase();
          if (conf !== "BORRAR") {
            await appAlert("Escribe BORRAR (en mayúsculas) para confirmar.");
            return;
          }
          const ok = await appConfirm(
            "¿Eliminar tu cuenta para siempre? Se borrarán fotos, videos, productos y datos.",
          );
          if (!ok) return;
          const codigo =
            state.account?.client?.codigo_cliente ||
            state.auth?.client?.codigo_cliente ||
            state.auth?.codigo_cliente ||
            state.auth?.client?.codigo ||
            "";
          const session =
            state.auth?.session || state.auth?.token || "";
          if (!codigo) {
            await appAlert("No se encontró el código de tu cuenta. Cierra sesión y vuelve a entrar.");
            return;
          }
          try {
            showLoader("Eliminando cuenta…");
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 20000);
            let res;
            try {
              res = await fetch(EDGE_FUNCTION_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: ctrl.signal,
                body: JSON.stringify({
                  action: "client_delete_self",
                  confirm: "BORRAR",
                  codigoCliente: codigo,
                  codigo_cliente: codigo,
                  session,
                  token: session,
                }),
              });
            } finally {
              clearTimeout(timer);
            }
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.error) {
              throw new Error(data.error || ("Error " + res.status + " al borrar"));
            }
            hideLoader();
            state.auth = null;
            state.account = null;
            state.panel = null;
            state.adminSelected = null;
            await appAlert("Cuenta eliminada. Todos tus datos fueron borrados.");
            render();
          } catch (err) {
            hideLoader();
            const msg =
              err && err.name === "AbortError"
                ? "Tiempo de espera agotado. Revisa la Edge Function o inténtalo de nuevo."
                : (err.message || "No se pudo borrar la cuenta");
            await appAlert(msg);
          }
        });

        app.querySelector("#carta-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          try {
            showLoader("Guardando carta…");
            const entradas = String(fd.get("carta_entradas") || "")
              .split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 10);
            const segundos = String(fd.get("carta_segundos") || "")
              .split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 10);
            const texto = [
              entradas.length ? "Entradas:\n" + entradas.join("\n") : "",
              segundos.length ? "Segundos:\n" + segundos.join("\n") : "",
            ].filter(Boolean).join("\n\n");
            const fondo = String(fd.get("carta_diaria_fondo") || "");
            const mensaje = String(fd.get("carta_mensaje") || "");
            // fusionar en estilo_marco local por si la DB no tiene columnas
            let extra = {};
            try {
              const raw = state.account?.client?.estilo_marco || "{}";
              if (String(raw).startsWith("{")) extra = JSON.parse(raw);
            } catch (_) { extra = {}; }
            extra.carta_diaria = true;
            extra.carta_texto = texto;
            extra.carta_fondo = fondo;
            extra.carta_mensaje = mensaje;
            await send({
              action: "client_save",
              profile: {
                carta_diaria_activa: true,
                carta_diaria_texto: texto,
                carta_diaria_fondo: fondo,
                carta_mensaje: mensaje,
                estilo_marco: JSON.stringify(extra),
              },
            });
            state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
            if (state.account?.client) {
              state.account.client.carta_diaria_activa = true;
              state.account.client.carta_diaria_texto = texto;
              state.account.client.carta_diaria_fondo = fondo;
              state.account.client.carta_mensaje = mensaje;
              state.account.client.estilo_marco = JSON.stringify(extra);
            }
            hideLoader();
            await appAlert("Carta del día guardada. Ya debe verse en tu perfil público.");
          } catch (err) {
            hideLoader();
            await appAlert(err.message);
          }
        });

        // QR copiar / descargar
        const copyBtn = app.querySelector("#copy-qr-link");
        if (copyBtn) {
          copyBtn.onclick = async () => {
            const text = (app.querySelector("#qr-link-text")?.textContent || "").trim();
            if (!text) return void appAlert("No hay enlace");
            try {
              if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
              } else {
                const ta = document.createElement("textarea");
                ta.value = text;
                ta.style.position = "fixed";
                ta.style.left = "-9999px";
                document.body.appendChild(ta);
                ta.select();
                document.execCommand("copy");
                ta.remove();
              }
              copyBtn.textContent = "¡Copiado!";
              setTimeout(() => (copyBtn.textContent = "Copiar enlace"), 1500);
            } catch (err) {
              prompt("Copia el enlace manualmente:", text);
            }
          };
        }
        // Formatos: click para seleccionar
        app.querySelectorAll("[data-format-id]").forEach((el) => {
          el.onclick = () => {
            const id = el.getAttribute("data-format-id");
            if (!id) return;
            app.querySelectorAll("[data-format-id]").forEach((x) => x.classList.remove("selected"));
            el.classList.add("selected");
            const hid = app.querySelector("#formato-id-input");
            if (hid) hid.value = id;
            // actualizar cliente en memoria para que al guardar y al previsualizar se note
            if (state.client) {
              state.client.formato_id = id;
              state.client.formatoId = id;
            }
          };
        });
        app.querySelectorAll("[data-format-sub]").forEach((btn) => {
          btn.onclick = () => {
            state.formatSub = btn.getAttribute("data-format-sub") || "home";
            if (state.formatSub === "colores") state.colorSection = btn.getAttribute("data-color-section") || state.colorSection || "menu";
            const body = app.querySelector("#account-body");
            if (body) {
              body.innerHTML = accountTab("colors");
              bindAccountForms();
            }
          };
        });
        app.querySelectorAll("[data-color-section]").forEach((btn) => btn.addEventListener("click", () => {
          state.colorSection = btn.dataset.colorSection || "menu";
          app.querySelectorAll("[data-color-section]").forEach((tab)=>tab.classList.toggle("active",tab===btn));
          app.querySelectorAll("[data-color-panel]").forEach((panel)=>{panel.hidden=panel.dataset.colorPanel!==state.colorSection;});
        }));
        app.querySelectorAll("[data-extras-sub]").forEach((btn) => {
          btn.onclick = () => {
            state.extrasSub = btn.getAttribute("data-extras-sub") || "home";
            const body = app.querySelector("#account-body");
            if (body) {
              body.innerHTML = accountTab("extras");
              bindAccountForms();
            }
          };
        });
        // Añadir pregunta
        const qaAdd = app.querySelector("#qa-add");
        if (qaAdd) {
          qaAdd.onclick = () => {
            const list = app.querySelector("#qa-list");
            if (!list) return;
            const n = list.querySelectorAll("[data-qa-row]").length + 1;
            const card = document.createElement("div");
            card.className = "card";
            card.setAttribute("data-qa-row", "");
            card.innerHTML = `<div class="field"><label>Pregunta ${n}</label><input data-qa-pregunta placeholder="Escribe la pregunta"></div><div class="field"><label>Respuesta</label><textarea data-qa-respuesta rows="2" placeholder="Respuesta"></textarea></div><button type="button" class="action" data-remove-qa>Quitar</button>`;
            list.appendChild(card);
            card.querySelector("[data-remove-qa]").onclick = () => card.remove();
          };
        }
        app.querySelectorAll("[data-remove-qa]").forEach((btn) => {
          btn.onclick = () => btn.closest("[data-qa-row]")?.remove();
        });

        const sw = app.querySelector("#switch-registro-gratis");
        if (sw) {
          sw.onchange = async () => {
            try {
              showLoader("Guardando configuración…");
              const r = await send({ action: "admin_config", registro_gratis: sw.checked });
              state.registroGratis = Boolean(r.registro_gratis);
              if (state.account) state.account.registro_gratis = state.registroGratis;
              hideLoader();
            } catch (error) {
              hideLoader();
              sw.checked = !sw.checked;
              void appAlert(error.message);
            }
          };
        }

app
          .querySelector("#profile-save-form")
          ?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
                        const studyHidden = form.querySelector('[name="estudios"]');
            if (studyHidden) {
              studyHidden.value = [...form.querySelectorAll("[data-study-edit-row]")]
                .map((row) => {
                  const tipo = (row.querySelector("[data-study-tipo]")?.value || "Carrera").trim();
                  const titulo = (row.querySelector("[data-study-titulo]")?.value || "").trim();
                  const inst = (row.querySelector("[data-study-institucion]")?.value || "").trim();
                  const ini = (row.querySelector("[data-study-inicio]")?.value || "").trim();
                  const fin = (row.querySelector("[data-study-fin]")?.value || "").trim();
                  const det = (row.querySelector("[data-study-detalle]")?.value || "").trim();
                  if (!titulo && !inst) return "";
                  return [tipo, titulo, inst, ini, fin, det].join("||");
                })
                .filter(Boolean)
                .join("\n");
            }
            const expHidden = form.querySelector('[name="experiencia"]');
            if (expHidden) {
              expHidden.value = [...form.querySelectorAll("[data-exp-edit-row]")]
                .map((row) => {
                  const t = (row.querySelector("[data-exp-titulo]")?.value || "").trim();
                  const d = (row.querySelector("[data-exp-detalle]")?.value || "").trim();
                  if (!t && !d) return "";
                  return t + "||" + d;
                })
                .filter(Boolean)
                .join("\n");
            }
            const fd = new FormData(form);
            try {
              showLoader("Guardando perfil…");
              const profile = Object.fromEntries(fd);
              const secSel = [...(form.querySelector('[name="btnSecondary"]')?.selectedOptions || [])].map((o) => o.value);
              const isBusiness = String(state.account?.client?.tipo_perfil || "").toUpperCase() === "NEGOCIO";
              let prevExtra = {};
              try {
                const raw = state.account?.client?.estilo_marco || "";
                if (String(raw).startsWith("{")) prevExtra = JSON.parse(raw);
              } catch (_) {}
              const c = state.account?.client || {};
              const has = (name) => form.querySelector(`[name="${name}"]`) != null;
              const nextExtra = {
                ...prevExtra,
                font: has("tipografia") ? (profile.tipografia || "system-ui") : (prevExtra.font || "system-ui"),
                letra2: has("colorLetra2") ? (profile.colorLetra2 || "") : (prevExtra.letra2 || ""),
                btnLetra: has("btnLetra") ? (profile.btnLetra || "") : (prevExtra.btnLetra || ""),
                btnSel: has("colorBotonSel") ? (profile.colorBotonSel || "") : (prevExtra.btnSel || ""),
                redes: has("redFacebook") || has("redInstagram") || has("redTiktok") || has("redWhatsapp")
                  ? (() => {
                      const rawWa = String(profile.redWhatsapp || "").trim();
                      let wa = rawWa;
                      if (wa && !/^https?:\/\//i.test(wa) && !/wa\.me/i.test(wa)) {
                        let d = wa.replace(/\D/g, "");
                        if (d.length === 9 && d.startsWith("9")) d = "51" + d;
                        wa = d ? "https://wa.me/" + d : "";
                      } else if (wa && /wa\.me/i.test(wa) && !/^https?:\/\//i.test(wa)) {
                        wa = "https://" + wa.replace(/^\/\//, "");
                      }
                      return {
                        facebook: String(profile.redFacebook || "").trim(),
                        instagram: String(profile.redInstagram || "").trim(),
                        tiktok: String(profile.redTiktok || "").trim(),
                        whatsapp: wa,
                      };
                    })()
                  : (prevExtra.redes || {}),
                map_lat: has("mapLat") ? String(profile.mapLat || "").trim() : (prevExtra.map_lat || ""),
                map_lng: has("mapLng") ? String(profile.mapLng || "").trim() : (prevExtra.map_lng || ""),
                maps: has("maps") ? String(profile.maps || "").trim() : (prevExtra.maps || ""),
                direccion: has("direccion") ? String(profile.direccion || "").trim() : (prevExtra.direccion || ""),
                menuSel: has("menuLetraSel") ? (profile.menuLetraSel || "") : (prevExtra.menuSel || ""),
                menuNo: has("menuLetraNo") ? (profile.menuLetraNo || "") : (prevExtra.menuNo || ""),
                menuBg: has("menuFondo") ? (profile.menuFondo || "") : (prevExtra.menuBg || ""),
                // menú y botones NO comparten color
                menuSize: has("menuSize") ? (profile.menuSize || "13") : (prevExtra.menuSize || "13"),
                menu_position: profile.menu_pos_enabled === "1" ? { x: Math.max(5, Math.min(95, Number(profile.menu_pos_x || 50))), y: Math.max(5, Math.min(95, Number(profile.menu_pos_y || 18))), enabled:true } : (prevExtra.menu_position || {enabled:false}),
                tituloBorde: has("tituloBorde") ? (profile.tituloBorde || "") : (prevExtra.tituloBorde || ""),
                tituloFondo: has("tituloFondo") ? (profile.tituloFondo || "") : (prevExtra.tituloFondo || ""),
                tituloSombra: has("tituloSombra") ? (profile.tituloSombra || "") : (prevExtra.tituloSombra || ""),
                tituloBordeW: has("tituloBordeW")
                  ? Math.min(3, Math.max(0, Number(profile.tituloBordeW || 0)))
                  : Math.min(3, Math.max(0, Number(prevExtra.tituloBordeW || 0))),
                tituloSize: has("tituloSize") ? (profile.tituloSize || "34") : (prevExtra.tituloSize || "34"),
                chatTransparente: prevExtra.chatTransparente !== false,
                carta_diaria: !!(c.carta_diaria_activa || prevExtra.carta_diaria),
                carta_texto: c.carta_diaria_texto || prevExtra.carta_texto || "",
                carta_fondo: c.carta_diaria_fondo || prevExtra.carta_fondo || "",
                carta_mensaje: c.carta_mensaje || prevExtra.carta_mensaje || "",
                sin_titulo: has("sin_titulo")
                  ? form.querySelector('[name="sin_titulo"]')?.checked === true
                  : !!prevExtra.sin_titulo,
                secColor: has("secColor") ? (profile.secColor || "") : (prevExtra.secColor || ""),
                secGlow: has("secGlow") ? (profile.secGlow || "") : (prevExtra.secGlow || ""),
                secFont: has("secFont") ? (profile.secFont || "") : (prevExtra.secFont || ""),
                secSize: has("secSize") ? (profile.secSize || "18") : (prevExtra.secSize || "18"),
                secTitleSize: has("secTitleSize") ? (profile.secTitleSize || "22") : (prevExtra.secTitleSize || "22"),
                pregColor: prevExtra.pregColor || "",
                pregGlow: prevExtra.pregGlow || "",
                pregGlowOn: prevExtra.pregGlowOn,
                pregSize: prevExtra.pregSize || "",
                pregFont: prevExtra.pregFont || "",
                secBg: has("secBg") ? (profile.secBg || "") : (prevExtra.secBg || ""),
                secBorder: has("secBorder") ? (profile.secBorder || "") : (prevExtra.secBorder || ""),
                appBorderColor: has("appBorderColor") ? (profile.appBorderColor || "") : (prevExtra.appBorderColor || ""),
                appBorderGlow: has("appBorderGlow") ? (profile.appBorderGlow || "") : (prevExtra.appBorderGlow || ""),
                loaderColor: has("loaderColor") ? (profile.loaderColor || "") : (prevExtra.loaderColor || ""),
                opcion_extra: prevExtra.opcion_extra || null,
                calendario: prevExtra.calendario || null,
                calendario_mes: prevExtra.calendario_mes || null,
                calendario_activo: prevExtra.calendario_activo,
                valoraciones_activo: prevExtra.valoraciones_activo,
                apertura: (function () {
                  if (!form.querySelector('[name="ap_showMenu"]') && !form.querySelector('[name="ap_menuSlot"]')) {
                    return prevExtra.apertura || {};
                  }
                  return {
                    modo: String(form.querySelector('[name="ap_modo"]')?.value || prevExtra.apertura?.modo || "clasica"),
                    showMenu: !!form.querySelector('[name="ap_showMenu"]')?.checked,
                    showBotones: !!form.querySelector('[name="ap_showBotones"]')?.checked,
                    showChat: !!form.querySelector('[name="ap_showChat"]')?.checked,
                    chatFirst: !!form.querySelector('[name="ap_chatFirst"]')?.checked,
                    hideVideo: !!form.querySelector('[name="ap_hideVideo"]')?.checked,
                    showCart: form.querySelector('[name="ap_showCart"]') ? !!form.querySelector('[name="ap_showCart"]')?.checked : (prevExtra.apertura?.showCart !== false && prevExtra.apertura?.showCart !== "false"),
                    menuSlot: String(form.querySelector('[name="ap_menuSlot"]')?.value || "menu"),
                    videoMins: Number(form.querySelector('[name="ap_videoMins"]')?.value || 0) || 0,
                  };
                })(),
                // redes ya se asignó arriba desde el formulario (no sobrescribir)
                ia_prompt: prevExtra.ia_prompt,
                ia_conocimiento: prevExtra.ia_conocimiento,
                ia_personalidad: prevExtra.ia_personalidad,
              };
              // textos menú / botones + mostrar-ocultar
              const labKeys = ["perfil","chat","questions","experience","info","maps","products","subastas","carta","opcion","calendario","valoraciones","gallery"];
              {
                const labelsMenu = { ...(prevExtra.labelsMenu || {}) };
                const menuShow = { ...(prevExtra.menuShow || {}) };
                const menuActions = { ...(prevExtra.menuActions || {}) };
                let touchedMenu = false;
                labKeys.forEach((k) => {
                  const labEl = form.querySelector('[name="lab_' + k + '"]');
                  const showEl = form.querySelector('[name="show_' + k + '"]');
                  const actionEl = form.querySelector('[name="action_' + k + '"]');
                  if (labEl) {
                    labelsMenu[k] = String(labEl.value || "").trim();
                    touchedMenu = true;
                  }
                  if (showEl) {
                    menuShow[k] = !!showEl.checked;
                    touchedMenu = true;
                  }
                  if (actionEl) { menuActions[k] = String(actionEl.value || k); touchedMenu = true; }
                });
                if (touchedMenu) {
                  nextExtra.labelsMenu = labelsMenu;
                  nextExtra.menuShow = menuShow;
                  nextExtra.menuActions = menuActions;
                  // si renombró la opción extra, actualizar también el nombre del botón
                  if (labelsMenu.opcion) {
                    nextExtra.opcion_extra = {
                      ...(prevExtra.opcion_extra || nextExtra.opcion_extra || {}),
                      boton: labelsMenu.opcion,
                      activa: (prevExtra.opcion_extra || nextExtra.opcion_extra || {}).activa !== false,
                    };
                  }
                } else {
                  if (prevExtra.labelsMenu) nextExtra.labelsMenu = prevExtra.labelsMenu;
                  if (prevExtra.menuShow) nextExtra.menuShow = prevExtra.menuShow;
                }
              }
              const blabKeys = ["chat","experience","questions","info","products","subastas","carta","opcion","gallery","calendario","valoraciones"];
              {
                const labelsBtn = { ...(prevExtra.labelsBtn || {}) };
                let touchedBtn = false;
                blabKeys.forEach((k) => {
                  const el = form.querySelector('[name="blab_' + k + '"]');
                  if (el) {
                    labelsBtn[k] = String(el.value || "").trim();
                    touchedBtn = true;
                  }
                });
                if (touchedBtn) {
                  nextExtra.labelsBtn = labelsBtn;
                  if (labelsBtn.opcion) {
                    nextExtra.opcion_extra = {
                      ...(nextExtra.opcion_extra || prevExtra.opcion_extra || {}),
                      boton: labelsBtn.opcion,
                      activa: (nextExtra.opcion_extra || prevExtra.opcion_extra || {}).activa !== false,
                    };
                  }
                } else if (prevExtra.labelsBtn) nextExtra.labelsBtn = prevExtra.labelsBtn;
              }
              if (has("btnSlot0") || has("btnLayout") || has("btnPrimary")) {
                const slots = [0,1,2,3,4,5].map((n) => {
                  const el = form.querySelector('[name="btnSlot' + n + '"]');
                  return el ? String(el.value || "none") : "none";
                });
                const filled = slots.filter((v) => v && v !== "none");
                const layout = String(form.querySelector('[name="btnLayout"]')?.value || "1g2p");
                const bfs = form.querySelector('[name="btn_font_size"]');
                if (bfs) nextExtra.btn_font_size = Number(bfs.value || 15);
                const cp = form.querySelector('[name="colorPrincipal"]');
                const cs2 = form.querySelector('[name="colorSecundario"]');
                const lb = form.querySelector('[name="btnLetra"]');
                const blendEl = form.querySelector('[name="btn_blend"]');
                nextExtra.btn_blend = !!(blendEl && blendEl.checked);
                if (form.querySelector('[name="colorBotonSel"]'))
                  nextExtra.btnSel = form.querySelector('[name="colorBotonSel"]').value;
                if (lb) nextExtra.btnLetra = lb.value;
                try {
                  await send({
                    action: "preferencias_save",
                    preferencias: {
                      boton_bg: nextExtra.btnSel || cp?.value || null,
                      boton_texto: lb?.value || nextExtra.btnLetra || null,
                      boton_secundario_bg: cs2?.value || null,
                      extra: { btn_blend: nextExtra.btn_blend, scope: "botones" },
                    },
                  });
                } catch (_) {}
                nextExtra.btnOrder = {
                  layout,
                  slots,
                  primary: filled[0] || (isBusiness ? "products" : "questions"),
                  secondary: filled.slice(1),
                };
                const labelsBtn = { ...(prevExtra.labelsBtn || nextExtra.labelsBtn || {}) };
                [0,1,2,3,4,5].forEach((n) => {
                  const el = form.querySelector('[name="blab_slot' + n + '"]');
                  if (el) labelsBtn["slot" + n] = String(el.value || "").trim();
                });
                nextExtra.labelsBtn = labelsBtn;
              } else if (prevExtra.btnOrder) {
                nextExtra.btnOrder = prevExtra.btnOrder;
              }
              // guardar colores de MENÚ aparte (no mezclar con botones)
              try {
                if (form.querySelector('[name="menuFondo"]') || form.querySelector('[name="menuLetraSel"]')) {
                  await send({
                    action: "preferencias_save",
                    preferencias: {
                      menu_bg: nextExtra.menuBg || null,
                      menu_texto: nextExtra.menuNo || null,
                      menu_activo: nextExtra.menuSel || null,
                      extra: { scope: "menu" },
                    },
                  });
                }
              } catch (_) {}
              profile.estilo_marco = JSON.stringify(nextExtra);
              if (has("sin_titulo")) {
                profile.ocultar_datos = form.querySelector('[name="sin_titulo"]')?.checked === true;
              } else {
                delete profile.ocultar_datos;
              }
              // no enviar campos de color vacíos que no están en el form
              if (!has("colorPrincipal")) delete profile.colorPrincipal;
              if (!has("colorSecundario")) delete profile.colorSecundario;
              if (!has("colorFondo")) delete profile.colorFondo;
              if (!has("colorTexto")) delete profile.colorTexto;
              // Si no hay campo formato en este form, conservar el actual (no borrar)
              if (!has("formatoId")) {
                delete profile.formatoId;
                delete profile.formato_id;
              } else if (!String(profile.formatoId || "").trim()) {
                // campo vacío: no enviar
                delete profile.formatoId;
                delete profile.formato_id;
              } else {
                profile.formato_id = profile.formatoId;
              }
              if (!has("tipografia")) delete profile.tipografia;
              await send({
                action: "client_save",
                profile,
              });
              try {
                state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
              } catch (_) {}
              hideLoader();
              await appAlert(
                "Datos guardados. Permanecerán aquí para que puedas modificarlos cuando quieras.",
              );
              // mantener pestaña formato / sub sección
              if (state.accountTab === "colors") {
                const body = app.querySelector("#account-body");
                if (body) {
                  body.innerHTML = accountTab("colors");
                  bindAccountForms();
                }
              }
            } catch (error) {
              hideLoader();
              void appAlert(error.message);
            }
          });
        app
          .querySelector("#media-form")
          ?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget),
              file = fd.get("file");
            try {
              showLoader("Subiendo archivo…");
              const kind = fd.get("kind");
              if (!file || !file.size) throw new Error("Elige un archivo");
              // límite blando: avisar si es muy pesado
              if (file.size > 15 * 1024 * 1024)
                throw new Error("El archivo supera 15 MB. Comprime el video (menos resolución o duración) e inténtalo de nuevo.");
              await send({
                action: "client_upload",
                kind,
                fileData: await compressImageDataUrl(await readDataUrl(file), 900, 0.72),
                fileName: file.name || "video.mp4",
              });
              try {
                state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
              } catch (_) {}
              hideLoader();
              await appAlert(
                kind === "video"
                  ? "Video actualizado. Reemplazó el anterior. Si no lo ves aún, cierra sesión y vuelve a entrar o recarga el perfil público."
                  : "Archivo subido. Reemplazó el anterior del mismo tipo.",
              );
            } catch (error) {
              hideLoader();
              void appAlert(error.message);
            }
          });
        app
          .querySelector("#questions-form")
          ?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            const rows = [...form.querySelectorAll("[data-qa-row]")].map((row) => ({
              pregunta: (row.querySelector("[data-qa-pregunta]")?.value || "").trim(),
              respuesta: (row.querySelector("[data-qa-respuesta]")?.value || "").trim(),
            })).filter((x) => x.pregunta);
            try {
              showLoader("Guardando preguntas…");
              await send({
                action: "client_save_questions",
                mode: "PRECONFIGURADA",
                questions: rows,
              });
              // Guardar estilo de preguntas en estilo_marco
              let prev = {};
              try {
                prev = JSON.parse((state.account && (state.account.cliente || state.account).estilo_marco) || "{}");
              } catch (_) {
                prev = {};
              }
              if (!prev || typeof prev !== "object") prev = {};
              prev.pregColor = String(fd.get("pregColor") || prev.pregColor || "#f8fafc");
              prev.pregGlow = String(fd.get("pregGlow") || prev.pregGlow || "#38bdf8");
              prev.pregGlowOn = !!fd.get("pregGlowOn");
              prev.pregSize = String(fd.get("pregSize") || prev.pregSize || "18");
              prev.pregFont = String(fd.get("pregFont") || prev.pregFont || "system-ui");
              await send({
                action: "client_save",
                profile: { estilo_marco: JSON.stringify(prev) },
              });
              state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
              hideLoader();
              void appAlert("Preguntas y estilo guardados.");
              render();
            } catch (error) {
              hideLoader();
              void appAlert(error.message);
            }
          });
        app.querySelector("#video-add")?.addEventListener("click", () => {
          const list = app.querySelector("#video-list");
          if (!list) return;
          const n = list.querySelectorAll("[data-video-row]").length + 1;
          const wrap = document.createElement("div");
          wrap.className = "field";
          wrap.dataset.videoRow = "";
          wrap.innerHTML = `<label>Video ${n}</label><div class="grid2"><input data-video-url type="url" placeholder="https://…"><button type="button" class="action" data-remove-video>Quitar</button></div>`;
          list.appendChild(wrap);
        });
        app.querySelectorAll("[data-remove-video]").forEach((btn) =>
          btn.addEventListener("click", () => btn.closest("[data-video-row]")?.remove()),
        );
        app
          .querySelector("#youtube-form")
          ?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            try {
              showLoader("Guardando galería…");
              await send({
                action: "client_save_youtube",
                links: [...app.querySelectorAll("[data-video-url]")]
                  .map((el) => {
                    let u = el.value.trim().replace(/\s+/g, "");
                    if (!u) return "";
                    if (!/^https?:\/\//i.test(u)) u = "https://" + u;
                    u = u.replace(/^https?:\/\/+\.?www\./i, "https://www.");
                    return u;
                  })
                  .filter(Boolean),
              });
              hideLoader();
              void appAlert("Galería guardada.");
            } catch (error) {
              hideLoader();
              void appAlert(error.message);
            }
          });
        
        // Vista previa en vivo de colores
        app.querySelectorAll("[data-live-preview]").forEach((el) => {
          const upd = () => {
            const kind = el.getAttribute("data-live-preview");
            if (kind === "botones") {
              const bg = app.querySelector('[name="colorPrincipal"]')?.value
                || app.querySelector('[name="colorBotonSel"]')?.value
                || "#38bdf8";
              const bg2 = app.querySelector('[name="colorSecundario"]')?.value || "#a78bfa";
              const tx = app.querySelector('[name="btnLetra"]')?.value || "#ffffff";
              const tx2 = app.querySelector('[name="letraSecundario"]')?.value || tx;
              const fs = app.querySelector('[name="btn_font_size"]')?.value || 15;
              const blend = app.querySelector('[name="btn_blend"]')?.checked;
              const a = app.querySelector("#pv-btn-main");
              const b = app.querySelector("#pv-btn-sec");
              if (a) {
                a.style.background = blend
                  ? "linear-gradient(135deg," + bg + "," + bg2 + ")"
                  : bg;
                a.style.color = tx;
                a.style.fontSize = fs + "px";
              }
              if (b) {
                b.style.background = bg2;
                b.style.color = tx2;
                b.style.fontSize = Math.max(12, Number(fs) - 1) + "px";
              }
            }
            if (kind === "menu") {
              const bg = app.querySelector('[name="menuFondo"]')?.value || "#06101b";
              const tx = app.querySelector('[name="menuLetraNo"]')?.value || "#e2e8f0";
              const ac = app.querySelector('[name="menuLetraSel"]')?.value || "#041018";
              const box = app.querySelector("[data-pv-menu-bar]");
              if (box) box.style.background = bg;
              app.querySelectorAll("[data-pv-menu-item]").forEach((s) => {
                if (s.classList.contains("pv-on")) {
                  s.style.color = ac;
                  s.style.borderBottomColor = ac;
                } else s.style.color = tx;
              });
            }
            if (kind === "chat") {
              const band = app.querySelector('[name="chat_band_bg"]')?.value;
              const txt = app.querySelector('[name="chat_band_text"]')?.value;
              const sub = app.querySelector('[name="chat_band_sub"]')?.value;
              const sz = app.querySelector('[name="chat_band_size"]')?.value;
              const inp = app.querySelector('[name="chat_input_bg"]')?.value;
              const pb = app.querySelector("#pv-band");
              const pi = app.querySelector("#pv-input");
              const pn = app.querySelector("#pv-band-name");
              const pp = app.querySelector("#pv-band-price");
              const lab = app.querySelector("#pv-band-size-lab");
              if (pb && band) pb.style.background = band;
              if (pi && inp) pi.style.background = inp;
              if (pn && txt) pn.style.color = txt;
              if (pn && sz) pn.style.fontSize = sz + "px";
              if (pp && sub) pp.style.color = sub;
              if (pp && sz) pp.style.fontSize = Math.max(10, Number(sz) - 2) + "px";
              if (lab && sz) lab.textContent = sz + "px";
              const bor = app.querySelector('[name="chat_band_border"]')?.value;
              const bw = app.querySelector('[name="chat_band_border_w"]')?.value;
              const blab = app.querySelector("#pv-border-w-lab");
              if (blab && bw != null) blab.textContent = bw + "px";
              const title = app.querySelector('[name="chat_band_title"]')?.value;
              const titleC = app.querySelector('[name="chat_band_title_color"]')?.value;
              const op = app.querySelector('[name="chat_band_opacity"]')?.value;
              const rad = app.querySelector('[name="chat_band_radius"]')?.value;
              const st = app.querySelector('[name="chat_band_style"]')?.value;
              const pt = app.querySelector("#pv-band-title");
              const opLab = app.querySelector("#pv-band-op-lab");
              const radLab = app.querySelector("#pv-band-rad-lab");
              if (pt) {
                if (title != null) pt.textContent = title || "Productos";
                if (titleC) pt.style.color = titleC;
              }
              if (opLab && op != null) opLab.textContent = op;
              if (radLab && rad != null) radLab.textContent = rad + "px";
              if (pb) {
                if (band) {
                  if (st === "gradient")
                    pb.style.background = "linear-gradient(90deg," + band + ",#00000055)";
                  else if (st === "glass")
                    pb.style.background = band;
                  else pb.style.background = band;
                }
                if (op != null) pb.style.opacity = op;
                if (rad != null) pb.style.borderRadius = rad + "px";
                if (st === "glass") {
                  pb.style.backdropFilter = "blur(10px)";
                  pb.style.webkitBackdropFilter = "blur(10px)";
                } else {
                  pb.style.backdropFilter = "";
                  pb.style.webkitBackdropFilter = "";
                }
              }
            }
          };
          el.addEventListener("input", upd);
          el.addEventListener("change", upd);
          upd();
        });

        app.querySelectorAll("[data-cart-sub]").forEach((b) => {
          b.addEventListener("click", () => {
            state.cartSub = b.getAttribute("data-cart-sub") || "productos";
            if (state.cartSub !== "productos") state.productEdit = null;
            state._prodRefreshed = false;
            render();
          });
        });

        const renderPedidosBox = async () => {
          const box = app.querySelector("#ventas-box");
          if (!box) return;
          box.innerHTML = "<p class='message' style='opacity:.7'>Actualizando…</p>";
          try {
            // Resumen permanente desde historial (entregados)
            let histGasto = 0;
            let histGan = 0;
            try {
              const hCall = typeof send === "function"
                ? send({ action: "historial_list" })
                : edge({
                    action: "historial_list",
                    session: state.auth?.session || state.auth?.token,
                    token: state.auth?.token || state.auth?.session,
                    role: state.auth?.role || "client",
                  });
              const hr = await Promise.race([
                hCall,
                new Promise((res) => setTimeout(() => res({ historial: [] }), 8000)),
              ]);
              let histPerdida = 0;
              (hr.historial || []).forEach((p) => {
                const st = String(p.estado || "").toLowerCase();
                if (st.includes("cancel")) return;
                const total = Number(p.total || 0);
                const gasto = Number(p.costo != null ? p.costo : 0);
                const gan = Number(p.ganancia != null ? p.ganancia : total - gasto);
                const canal = String(p.canal || "").toLowerCase();
                histGasto += gasto;
                if (canal === "tomar" || (total <= 0 && gasto > 0)) {
                  histPerdida += gasto;
                } else {
                  histGan += gan;
                }
              });
              window._wpHistPerdida = histPerdida;
            } catch (_) {}

            const histPerdida = Number(window._wpHistPerdida || 0);
            const resumenHtml =
              "<div class='card' style='margin-bottom:12px;padding:14px;border:1px solid #4ade8044;background:#14532d33'>" +
              "<div style='font-size:11px;opacity:.85;margin-bottom:8px;font-weight:800;letter-spacing:.04em'>RESUMEN ACUMULADO (S/.)</div>" +
              "<div style='display:flex;justify-content:space-between;margin-bottom:6px'><span>Gasto operativo total</span><b>S/. " +
              histGasto.toFixed(2) +
              "</b></div>" +
              "<div style='display:flex;justify-content:space-between;margin-bottom:6px'><span>Pérdidas (tomas sin venta)</span><b style='color:#f87171'>S/. " +
              histPerdida.toFixed(2) +
              "</b></div>" +
              "<div style='display:flex;justify-content:space-between'><span>Ganancia neta total</span><b style='color:#4ade80;font-size:18px'>S/. " +
              histGan.toFixed(2) +
              "</b></div>" +
              "</div>";

            const call = typeof send === "function"
              ? send({ action: "pedidos_list", solo_pendientes: true })
              : edge({
                  action: "pedidos_list",
                  solo_pendientes: true,
                  session: state.auth?.session || state.auth?.token,
                  token: state.auth?.token || state.auth?.session,
                  role: state.auth?.role || "client",
                });
            const r = await Promise.race([
              call,
              new Promise((_, rej) => setTimeout(() => rej(new Error("Tiempo de espera agotado al cargar pedidos")), 20000)),
            ]);
            if (r && r.error) throw new Error(r.error);
            let list = r.pedidos || [];
            list = list.filter((p) => {
              const st = String(p.estado || "pendiente").toLowerCase();
              return st !== "entregado" && st !== "vendido" && st !== "cancelado" && st !== "cancelada";
            });
            if (!list.length) {
              box.innerHTML =
                resumenHtml +
                "<p class='message'>No hay pedidos pendientes.</p>";
              return;
            }
            const monOf = (m) => "S/.";
            // Agrupar por cliente (un renglón por nombre)
            const groups = {};
            list.forEach((p) => {
              const key =
                String(p.orden_id || p.ordenId || "").trim() ||
                String(p.id || p.pedido_id || "").trim() ||
                (String(p.nombre_cliente || "Sin nombre").trim() +
                  "|" +
                  String(p.created_at || "").slice(0, 19));
              if (!groups[key]) groups[key] = [];
              groups[key].push(p);
            });
            const groupKeys = Object.keys(groups);
            box.innerHTML =
              resumenHtml +
              groupKeys
                .map((gkey) => {
                  const items = groups[gkey];
                  const name =
                    String((items[0] && items[0].nombre_cliente) || "Sin nombre").trim() ||
                    "Sin nombre";
                  const totalG = items.reduce((s, p) => s + Number(p.total || 0), 0);
                  const nItems = items.length;
                  const when = String((items[0] && items[0].created_at) || "")
                    .replace("T", " ")
                    .slice(0, 16);
                  return (
                    "<div class='card pedido-grupo' style='margin-bottom:10px;padding:12px;border:1px solid #f8717166;background:#7f1d1d28;cursor:pointer' data-pedido-group='" +
                    String(gkey).replace(/'/g, "&#39;") +
                    "'>" +
                    "<div style='display:flex;justify-content:space-between;align-items:center;gap:8px'>" +
                    "<div><b style='font-size:16px;color:#fecaca'>👤 " +
                    String(name) +
                    "</b><br><span style='font-size:12px;opacity:.9'>" +
                    nItems +
                    (nItems === 1 ? " producto" : " productos") +
                    " · S/. " +
                    totalG.toFixed(2) +
                    (when ? " · " + when : "") +
                    "</span></div>" +
                    "<span style='font-size:22px;opacity:.7'>›</span></div>" +
                    "<div class='pedido-group-detail' hidden style='margin-top:12px;border-top:1px solid #ffffff22;padding-top:10px'></div>" +
                    "</div>"
                  );
                })
                .join("");

            const renderGroupDetail = (container, items) => {
              const monOf = (m) => "S/.";
              container.innerHTML = items
                .map((p) => {
                  const mon = monOf(p.moneda);
                  const total = Number(p.total || 0);
                  const cant = Number(p.cantidad || 1) || 1;
                  const gastoEst = Number(p.costo != null ? p.costo : 0);
                  const ganEst = total - gastoEst;
                  const fecha = p.created_at
                    ? new Date(p.created_at).toLocaleString("es-PE", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "";
                  return (
                    "<div class='card' style='margin-bottom:8px;padding:10px;background:#0b1220;border:1px solid #ffffff18' data-pedido-id='" +
                    String(p.id || "") +
                    "'>" +
                    "<b style='color:#fecaca'>" +
                    String(p.producto || "Producto") +
                    "</b> × " +
                    "<input type='number' min='1' step='1' data-pedido-qty='" +
                    String(p.id || "") +
                    "' value='" +
                    String(cant) +
                    "' style='width:56px;padding:4px 6px;border-radius:8px;border:1px solid #ffffff33;background:#0b1220;color:#fff;font-weight:800;text-align:center' />" +
                    (p.notas || p.descripcion_pedido
                      ? "<br><span style='color:#fde68a;font-size:12px'>📝 " +
                        String(p.notas || p.descripcion_pedido) +
                        "</span>"
                      : "") +
                    "<br><span style='font-size:12px;opacity:.85'>" +
                    String(p.canal || "") +
                    (fecha ? " · " + fecha : "") +
                    "</span>" +
                    "<div style='margin-top:6px;font-size:13px'>Total <b>" +
                    mon +
                    " " +
                    total.toFixed(2) +
                    "</b> · Gasto S/. " +
                    gastoEst.toFixed(2) +
                    " · Ganancia <b style='color:#4ade80'>S/. " +
                    ganEst.toFixed(2) +
                    "</b></div>" +
                    "<div style='display:flex;gap:6px;margin-top:8px'>" +
                    "<button type='button' class='action' data-marcar-vendido='" +
                    String(p.id || "") +
                    "' style='flex:1;background:#22c55e;color:#052e16;font-weight:900'>Entregado</button>" +
                    "<button type='button' class='action' data-marcar-cancelado='" +
                    String(p.id || "") +
                    "' style='flex:1;background:#ef4444;color:#fff;font-weight:900'>Cancelar</button>" +
                    "</div></div>"
                  );
                })
                .join("");
              // re-bind deliver/cancel for these buttons - call existing by dispatching need bindPedidoActions
              if (typeof window._wpBindPedidoActions === "function") {
                window._wpBindPedidoActions(container);
              }
            };

            box.querySelectorAll("[data-pedido-group]").forEach((card) => {
              card.onclick = (ev) => {
                if (ev.target.closest("[data-marcar-vendido],[data-marcar-cancelado]")) return;
                const name = card.getAttribute("data-pedido-group");
                const detail = card.querySelector(".pedido-group-detail");
                if (!detail) return;
                if (!detail.hidden) {
                  detail.hidden = true;
                  detail.innerHTML = "";
                  return;
                }
                detail.hidden = false;
                renderGroupDetail(detail, groups[name] || []);
              };
            });

            // noop join placeholder removed
            const __pedidosGrouped = true;
            void __pedidosGrouped;
            // actualizar ganancia neta al editar gasto operativo
            box.querySelectorAll("[data-gasto-op]").forEach((inp) => {
              const card = inp.closest(".card");
              const ganEl = card && card.querySelector("[data-gan-neta]");
              const totalTxt = card && card.querySelector("b");
              inp.addEventListener("input", () => {
                if (!card || !ganEl) return;
                const venta = Number(
                  (card.textContent.match(/Venta\s*S\/\s*([0-9.]+)/) || [])[1] ||
                    (card.textContent.match(/Venta.*?([0-9]+\.[0-9]{2})/) || [])[1] ||
                    0,
                );
                // leer venta del label hermano
                let ventaNum = 0;
                card.querySelectorAll("div").forEach((d) => {
                  if (/^\s*Venta/.test(d.textContent || "")) {
                    const m = (d.textContent || "").match(/([0-9]+(?:\.[0-9]+)?)/g);
                    if (m && m.length) ventaNum = Number(m[m.length - 1]);
                  }
                });
                const gasto = Number(inp.value || 0);
                const gan = ventaNum - gasto;
                ganEl.textContent = "S/. " + gan.toFixed(2);
              });
            });
            box.querySelectorAll("[data-pedido-json]").forEach((card) => {
              card.addEventListener("click", (ev) => {
                if (ev.target.closest("button") || ev.target.closest("input")) return;
                try {
                  const raw = card.getAttribute("data-pedido-json") || "{}";
                  const d = JSON.parse(raw.replace(/&#39;/g, "'"));
                  const html =
                    "<div style='text-align:left;font-size:14px;line-height:1.5'>" +
                    "<b>Detalle del pedido</b><br><br>" +
                    "<b>Cliente:</b> " + (d.nombre_cliente || "—") + "<br>" +
                    "<b>Producto:</b> " + (d.producto || "—") + "<br>" +
                    "<b>Cantidad:</b> " + (d.cantidad || 1) + "<br>" +
                    "<b>Precio unit.:</b> S/. " + Number(d.precio || 0).toFixed(2) + "<br>" +
                    "<b>Total:</b> S/. " + Number(d.total || 0).toFixed(2) + "<br>" +
                    "<b>Canal:</b> " + (d.canal || "—") + "<br>" +
                    "<b>Estado:</b> " + (d.estado || "—") + "<br>" +
                    "<b>Fecha:</b> " + (d.created_at || "—") + "<br>" +
                    (d.notas || d.mensaje || d.descripcion
                      ? ("<b>Mensaje:</b> " + (d.notas || d.mensaje || d.descripcion) + "<br>")
                      : "") +
                    "</div>";
                  void appAlert(html, { html: true });
                } catch (e) {
                  void appAlert(String(e.message || e));
                }
              });
            });
            const bindPedidoActions = (root) => {
            const scope = root || box;
            scope.querySelectorAll("[data-pedido-qty]").forEach((inp) => {
              if (inp._wpBound) return;
              inp._wpBound = true;
              inp.onchange = () => {
                const qty = Math.max(1, Number(inp.value || 1) || 1);
                inp.value = String(qty);
                const card = inp.closest(".card");
                if (card) card.setAttribute("data-qty-edit", String(qty));
              };
              inp.onclick = (ev) => {
                try {
                  ev.stopPropagation();
                } catch (_) {}
              };
              inp.onmousedown = (ev) => {
                try {
                  ev.stopPropagation();
                } catch (_) {}
              };
            });
            scope.querySelectorAll("[data-marcar-vendido]").forEach((btn) => {
              if (btn._wpBound) return;
              btn._wpBound = true;
              btn.onclick = async () => {
                try {
                  const card = btn.closest(".card");
                  const gastoInp = card && card.querySelector("[data-gasto-op]");
                  const gastoOp = Number(gastoInp && gastoInp.value != null ? gastoInp.value : 0);
                  btn.disabled = true;
                  if (card) {
                    card.style.background = "#14532d";
                    card.style.borderColor = "#4ade80";
                    const st = document.createElement("div");
                    st.setAttribute("data-reg-status", "");
                    st.style.cssText = "padding:10px;text-align:center;font-weight:900;color:#bbf7d0;font-size:14px;margin-top:8px";
                    st.textContent = "⏳ Registrando entrega…";
                    card.appendChild(st);
                  }
                  btn.textContent = "Registrando…";
                  btn.style.background = "#16a34a";
                  const qtyInp = card && card.querySelector("[data-pedido-qty]");
                  const qtyEdit = qtyInp
                    ? Math.max(1, Number(qtyInp.value || 1) || 1)
                    : null;
                  if (qtyEdit != null) {
                    try {
                      await send({
                        action: "pedido_update_qty",
                        id: btn.getAttribute("data-marcar-vendido"),
                        cantidad: qtyEdit,
                      });
                    } catch (_) {}
                  }
                  const r = await send({
                    action: "pedido_vendido",
                    id: btn.getAttribute("data-marcar-vendido"),
                    gasto_operativo: gastoOp,
                    costo: gastoOp,
                    cantidad: qtyEdit,
                  });
                  try {
                    state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
                    try {
                      const lp = await send({ action: "client_list_products" });
                      if (lp && lp.products) state.account.products = lp.products;
                    } catch (_) {}
                  } catch (_) {}
                  if (card) {
                    card.style.background = "#14532d";
                    card.style.borderColor = "#4ade80";
                    card.innerHTML =
                      "<div style='padding:16px;text-align:center;font-weight:900;color:#bbf7d0;font-size:16px'>✓ ENTREGADO</div>";
                    setTimeout(() => {
                      try {
                        card.remove();
                      } catch (_) {}
                    }, 900);
                  }
                  try {
                    const lp = await send({ action: "client_list_products" });
                    if (lp && lp.products) {
                      state.account = state.account || {};
                      state.account.products = lp.products;
                    }
                  } catch (_) {}
                  setTimeout(() => {
                    void renderPedidosBox();
                  }, 950);
                } catch (e) {
                  btn.disabled = false;
                  btn.textContent = "Entregado";
                  void appAlert(e.message || String(e));
                }
              };
            });
            scope.querySelectorAll("[data-marcar-cancelado]").forEach((btn) => {
              if (btn._wpBound) return;
              btn._wpBound = true;
              btn.onclick = async () => {
                try {
                  if (!(await appConfirm("¿Cancelar pedido? No se descuenta stock."))) return;
                  const card = btn.closest(".card");
                  btn.disabled = true;
                  if (card) {
                    card.style.transition = "opacity .35s ease, transform .35s ease, background .25s";
                    card.style.background = "#7f1d1d";
                    card.style.borderColor = "#ef4444";
                    let st = card.querySelector("[data-cancel-status]");
                    if (!st) {
                      st = document.createElement("div");
                      st.setAttribute("data-cancel-status", "");
                      st.style.cssText =
                        "padding:10px;text-align:center;font-weight:900;color:#fecaca;font-size:14px;margin-top:8px";
                      card.appendChild(st);
                    }
                    st.textContent = "⏳ Cancelando…";
                  }
                  btn.textContent = "Cancelando…";
                  btn.style.background = "#991b1b";
                  await send({
                    action: "pedido_cancelar",
                    id: btn.getAttribute("data-marcar-cancelado"),
                  });
                  if (card) {
                    const st = card.querySelector("[data-cancel-status]");
                    if (st) st.textContent = "✓ Cancelado";
                    btn.textContent = "Cancelado";
                    await new Promise((r) => setTimeout(r, 700));
                    card.style.opacity = "0";
                    card.style.transform = "scale(0.96)";
                    await new Promise((r) => setTimeout(r, 320));
                    try {
                      const grupo = card.closest(".pedido-grupo");
                      card.remove();
                      // si el grupo quedó vacío, quitarlo también
                      if (grupo) {
                        const quedan = grupo.querySelectorAll(
                          "[data-marcar-vendido],[data-marcar-cancelado]",
                        );
                        if (!quedan.length) {
                          try {
                            grupo.remove();
                          } catch (_) {}
                        }
                      }
                    } catch (_) {}
                  }
                } catch (e) {
                  btn.disabled = false;
                  btn.textContent = "Cancelar";
                  void appAlert(e.message || String(e));
                }
              };
            });
            };
            window._wpBindPedidoActions = bindPedidoActions;
            bindPedidoActions(box);
          } catch (e) {
            console.error("pedidos", e);
            box.innerHTML =
              "<p class='message'>Error al cargar pedidos: " +
              (e.message || e) +
              "<br>Ejecuta el SQL de pedidos en Supabase y vuelve a desplegar el edge.</p>";
          }
        };

        const renderHistorialBox = async () => {
          const box = app.querySelector("#historial-box");
          if (!box) return;
          box.innerHTML = "<p class='message'>Cargando historial…</p>";
          const desde = app.querySelector("#hist-desde")?.value || "";
          const hasta = app.querySelector("#hist-hasta")?.value || "";
          try {
            const call = typeof send === "function"
              ? send({ action: "historial_list", desde, hasta })
              : edge({
                  action: "historial_list",
                  desde,
                  hasta,
                  session: state.auth?.session || state.auth?.token,
                  token: state.auth?.token || state.auth?.session,
                  role: state.auth?.role || "client",
                });
            const r = await Promise.race([
              call,
              new Promise((_, rej) => setTimeout(() => rej(new Error("Tiempo de espera agotado")), 20000)),
            ]);
            if (r && r.error) throw new Error(r.error);
            const list = r.historial || [];
            state._historialRows = list;
            if (!list.length) {
              box.innerHTML = "<p class='message'>Sin resultados en ese rango de fechas.</p>";
              return;
            }
            const monOf = (m) => (m === "USD" || m === "$" ? "$" : m === "EUR" ? "€" : "S/.");
            let totalG = 0;
            box.innerHTML =
              list
                .map((p) => {
                  const mon = monOf(p.moneda);
                  const total = Number(p.total || 0);
                  const gasto = Number(p.costo != null ? p.costo : 0);
                  const gan = Number(p.ganancia != null ? p.ganancia : total - gasto);
                  if (String(p.estado || "").includes("entreg")) totalG += gan || total;
                  const fecha = p.cerrado_at || p.created_at
                    ? new Date(p.cerrado_at || p.created_at).toLocaleString("es-PE")
                    : "";
                  return (
                    "<div class='card' style='margin-bottom:8px;padding:10px'>" +
                    "<b>" +
                    String(p.producto || "") +
                    "</b> × " +
                    String(p.cantidad || 1) +
                    "<br><span style='font-size:12px;opacity:.9'>" +
                    String(p.estado || "") +
                    (fecha ? " · " + fecha : "") +
                    "</span>" +
                    "<div style='margin-top:6px;font-size:12px;line-height:1.4'>" +
                    "<div>Venta: <b>" + mon + " " + total.toFixed(2) + "</b></div>" +
                    "<div>Gasto operativo: <b>" + mon + " " + gasto.toFixed(2) + "</b></div>" +
                    "<div>Ganancia neta: <b style='color:#4ade80'>" + mon + " " + gan.toFixed(2) + "</b></div>" +
                    "</div></div>"
                  );
                })
                .join("") +
              "<p style='font-weight:900;margin-top:10px'>Ganancia entregada en rango: S/. " +
              totalG.toFixed(2) +
              "</p>";
          } catch (e) {
            box.innerHTML = "<p class='message'>Error historial: " + (e.message || e) + "</p>";
          }
        };

        if ((state.accountTab === "carrito" || state.accountTab === "products") && (state.cartSub === "ventas" || state.cartSub === "pedidos")) {
          void renderPedidosBox();
          app.querySelector("#btn-refresh-pedidos")?.addEventListener("click", () => {
            void renderPedidosBox();
          });
        }
        if ((state.accountTab === "carrito" || state.accountTab === "products") && state.cartSub === "finanzas") {
          app.querySelector("#btn-reset-finanzas")?.addEventListener("click", () => {
            void (async () => {
              const ok = await appConfirm(
                "⚠️ ADVERTENCIA\n\nSe borrarán TODOS los datos de finanzas e historial de pedidos de esta cuenta.\nNo se podrán recuperar.\n\n¿Reiniciar finanzas de verdad?",
              );
              if (!ok) return;
              const ok2 = await appConfirm(
                "Última confirmación: esta acción es irreversible. ¿Continuar?",
              );
              if (!ok2) return;
              try {
                await send({ action: "finanzas_reset" });
                void appAlert("Finanzas reiniciadas. Los totales quedaron en cero.");
                state._finTick = Date.now();
                render();
              } catch (e) {
                void appAlert(e.message || String(e));
              }
            })();
          });
          app.querySelector("#btn-refresh-finanzas")?.addEventListener("click", () => {
            const box = app.querySelector("#finanzas-box") || app.querySelector("#ventas-box") || app.querySelector("[data-fin-box]");
            void (async () => {
              try {
                const r = await send({ action: "historial_list" });
                if (typeof renderFinanzas === "function") renderFinanzas(r.historial || r.pedidos || []);
                else {
                  // re-enter tab
                  state._finTick = Date.now();
                  render();
                }
              } catch (e) {
                void appAlert(e.message || String(e));
              }
            })();
          });
        }

        if ((state.accountTab === "carrito" || state.accountTab === "products") && state.cartSub === "historial") {
          void renderHistorialBox();
          app.querySelector("#btn-filtrar-hist")?.addEventListener("click", () => void renderHistorialBox());
          app.querySelector("#btn-pdf-hist")?.addEventListener("click", () => {
            const rows = state._historialRows || [];
            const desde = app.querySelector("#hist-desde")?.value || "";
            const hasta = app.querySelector("#hist-hasta")?.value || "";
            const w = window.open("", "_blank");
            if (!w) {
              void appAlert("Permite ventanas emergentes para exportar PDF");
              return;
            }
            const lines = rows
              .map((p) => {
                return (
                  "<tr><td>" +
                  String(p.producto || "") +
                  "</td><td>" +
                  String(p.cantidad || 1) +
                  "</td><td>" +
                  Number(p.total || 0).toFixed(2) +
                  "</td><td>" +
                  String(p.estado || "") +
                  "</td><td>" +
                  String(p.cerrado_at || p.created_at || "") +
                  "</td></tr>"
                );
              })
              .join("");
            w.document.write(
              "<html><head><title>Historial pedidos</title><style>body{font-family:system-ui;padding:20px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px;font-size:12px}h1{font-size:18px}</style></head><body>" +
                "<h1>Historial de pedidos</h1><p>Desde " +
                desde +
                " hasta " +
                hasta +
                "</p><table><thead><tr><th>Producto</th><th>Cant.</th><th>Total</th><th>Estado</th><th>Fecha</th></tr></thead><tbody>" +
                lines +
                "</tbody></table></body></html>"
            );
            w.document.close();
            setTimeout(() => w.print(), 400);
          });
        }

        
        
        
        // CV Servicios (fuera del bloque carrito)
        if (state.accountTab === "servicios") {
          const reloadServicios = () => {
            state.accountTab = "servicios";
            const body = app.querySelector("#account-body");
            if (body) {
              body.innerHTML = accountTab("servicios");
              bindAccountForms();
            }
          };
          app.querySelector("#btn-add-servicio")?.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            state.productEdit = { tipo: "servicio" };
            reloadServicios();
          });
          app.querySelector("#btn-cancel-servicio")?.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            state.productEdit = null;
            reloadServicios();
          });
          app.querySelectorAll("[data-edit-servicio]").forEach((btn) => {
            btn.addEventListener("click", (e) => {
              e.preventDefault();
              e.stopPropagation();
              const id = btn.getAttribute("data-edit-servicio");
              const list = (state.account && state.account.products) || [];
              const pr = list.find((x) => String(x.id) === String(id));
              state.productEdit = pr
                ? { ...pr, tipo: "servicio" }
                : { id, tipo: "servicio" };
              reloadServicios();
            });
          });
          app.querySelectorAll("[data-del-servicio]").forEach((btn) => {
            btn.addEventListener("click", async (e) => {
              e.preventDefault();
              e.stopPropagation();
              const id = btn.getAttribute("data-del-servicio");
              if (!(await appConfirm("¿Eliminar este servicio?"))) return;
              try {
                await send({ action: "client_product_delete", id });
                try {
                  const r = await send({ action: "client_list_products" });
                  if (r && r.products) {
                    state.account = state.account || {};
                    state.account.products = r.products;
                  }
                } catch (_) {}
                state.productEdit = null;
                reloadServicios();
              } catch (err) {
                void appAlert(err.message || String(err));
              }
            });
          });
        }

        if (state.accountTab === "servicios" || ((state.accountTab === "carrito" || state.accountTab === "products") && (state.cartSub === "productos" || !state.cartSub))) {
          const refreshProducts = async () => {
            try {
              const r = await send({ action: "client_list_products" });
              if (r && r.products) {
                state.account = state.account || {};
                state.account.products = r.products;
              } else {
                state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
              }
              state.productEdit = null;
              const body = app.querySelector("#account-body");
              if (body) {
                body.innerHTML = accountTab("carrito");
                bindAccountForms();
              }
            } catch (e) {
              void appAlert(e.message || String(e));
            }
          };
          app.querySelector("#btn-refresh-products")?.addEventListener("click", () => void refreshProducts());
          
          

          
          app.querySelector("#btn-add-product")?.addEventListener("click", () => {
            state.productEdit = {};
            const body = app.querySelector("#account-body");
            if (body) {
              body.innerHTML = accountTab("carrito");
              bindAccountForms();
            }
          });

          app.querySelector("#btn-cancel-product")?.addEventListener("click", () => {
            state.productEdit = null;
            const body = app.querySelector("#account-body");
            if (body) {
              body.innerHTML = accountTab("carrito");
              bindAccountForms();
            }
          });
          app.querySelectorAll("[data-edit-prod]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const id = btn.getAttribute("data-edit-prod");
              const list = state.account?.products || [];
              const pr = list.find((x) => String(x.id) === String(id));
              state.productEdit = pr ? { ...pr } : { id };
              const body = app.querySelector("#account-body");
              if (body) {
                body.innerHTML = accountTab("carrito");
                bindAccountForms();
              }
            });
          });
          app.querySelectorAll("[data-del-prod]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              const id = btn.getAttribute("data-del-prod");
              if (!(await appConfirm("¿Eliminar este producto?"))) return;
              try {
                await send({ action: "client_product_delete", id });
                await refreshProducts();
              } catch (e) {
                void appAlert(e.message || String(e));
              }
            });
          });
          
          app.querySelector("#prod-tipo-select")?.addEventListener("change", (ev) => {
            const v = ev.target.value;
            const box = app.querySelector("#servicio-fields");
            if (box) box.style.display = v === "servicio" ? "" : "none";
            const ls = app.querySelector("#label-stock");
            if (ls) ls.textContent = v === "servicio" ? "Cupos / disponibilidad" : "Stock";
          });

          app.querySelector("#product-one-form")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            const isCvServicio = form.getAttribute("data-cv-servicio") === "1";
            try {
                const originalDescription = String(state.productEdit?.descripcion || "");
                let productMeta = {};
                try { const ix=originalDescription.indexOf("@@MOCKUP@@"); if(ix>=0) productMeta=JSON.parse(originalDescription.slice(ix+10).trim()); } catch(_) {}
                const descriptionBase = String(fd.get("descripcion") || "").trim().split("@@MOCKUP@@")[0].trim();
                const options = String(fd.get("opciones_producto") || "").split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,10);
                productMeta.opciones = options;
                const descripcionGuardada = (options.length || (Array.isArray(productMeta.bases) && productMeta.bases.length)) ? descriptionBase + "\n@@MOCKUP@@" + JSON.stringify(productMeta) : descriptionBase;
              let foto = String(fd.get("foto") || "");
              const file = fd.get("fotoFile");
              if (file && file.size) {
                const up = await send({
                  action: "client_upload",
                  kind: "producto",
                  fileData: await compressImageDataUrl(await readDataUrl(file), 800, 0.7),
                  fileName: "prod-" + Date.now() + "-" + (file.name || "foto.jpg"),
                  productPhoto: true,
                });
                foto = up.url || up.publicUrl || foto;
              }
              const fotoUrl = String(fd.get("foto_url") || "").trim();
              if (fotoUrl && /^https?:\/\//i.test(fotoUrl)) foto = fotoUrl;
              await send({
                action: "client_product_upsert",
                product: {
                  id: String(fd.get("id") || ""),
                  tipo: isCvServicio
                    ? "servicio"
                    : String(fd.get("tipo") || "producto"),
                  descripcion: descripcionGuardada,
                  notas: String(fd.get("notas") || "").trim(),
                  precio: Number(fd.get("precio") || 0),
                  precio_compra: Number(fd.get("precio_compra") || 0),
                  stock: Number(fd.get("stock") || 0),
                  moneda: String(fd.get("moneda") || "PEN"),
                  foto,
                  foto_url: fotoUrl || null,
                  fecha_servicio: String(fd.get("fecha_servicio") || "") || null,
                  duracion_min: fd.get("duracion_min") !== "" ? Number(fd.get("duracion_min")) : null,
                  modalidad: String(fd.get("modalidad") || "") || null,
                  lugar: String(fd.get("lugar") || "") || null,
                  notas_servicio: String(fd.get("notas_servicio") || "") || null,
                },
              });
              state.productEdit = null;
              await refreshProducts();
              void appAlert(isCvServicio ? "Servicio guardado." : "Producto guardado.");
              if (isCvServicio) {
                state.accountTab = "servicios";
                const body = app.querySelector("#account-body");
                if (body) {
                  body.innerHTML = accountTab("servicios");
                  bindAccountForms();
                }
                return;
              }
            } catch (err) {
              void appAlert(err.message || String(err));
            }
          });
          // auto refresh from BD when entering lista
          if (!state.productEdit && !state._prodRefreshed) {
            state._prodRefreshed = true;
            void (async () => {
              try {
                const r = await send({ action: "client_list_products" });
                if (r && r.products) {
                  const prev = JSON.stringify((state.account?.products || []).map((x) => [x.id, x.stock]));
                  const next = JSON.stringify(r.products.map((x) => [x.id, x.stock]));
                  state.account = state.account || {};
                  state.account.products = r.products;
                  if (prev !== next) {
                    const body = app.querySelector("#account-body");
                    if (body && state.cartSub === "productos") {
                      body.innerHTML = accountTab("carrito");
                      bindAccountForms();
                    }
                  }
                }
              } catch (_) {}
              state._prodRefreshed = false;
            })();
          }
        }

        if (state.accountTab === "carrito" && state.cartSub === "venta") {
          const log = app.querySelector("#venta-directa-log");
          const input = app.querySelector("#venta-directa-input");
          const listaEl = app.querySelector("#venta-directa-lista");
          if (!state.ventaSel) state.ventaSel = []; // {key,descripcion,precio,stock,qty}
          const renderSel = () => {
            if (!listaEl) return;
            if (!state.ventaSel.length) {
              listaEl.innerHTML = "<p class='message' style='opacity:.7'>Busca un producto para venderlo en tienda.</p>";
              return;
            }
            listaEl.innerHTML = state.ventaSel
              .map((it, i) => {
                return (
                  "<div class='card' data-venta-i='" +
                  i +
                  "' style='margin-bottom:8px;padding:10px;display:flex;flex-wrap:nowrap;align-items:center;gap:8px;overflow-x:auto'>" +
                  "<div style='flex:1;min-width:0'><b style='display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis'>" +
                  esc(it.descripcion) +
                  "</b><span style='font-size:11px;opacity:.85'>S/. " +
                  Number(it.precio || 0).toFixed(2) +
                  " · stock " +
                  (it.stock != null ? it.stock : "—") +
                  "</span></div>" +
                  "<div style='display:flex;align-items:center;gap:6px;flex-wrap:nowrap;flex-shrink:0'>" +
                  "<button type='button' class='action' data-venta-minus='" +
                  i +
                  "' style='min-width:36px;background:#7f1d1d'>-</button>" +
                  "<b style='min-width:24px;text-align:center'>" +
                  it.qty +
                  "</b>" +
                  "<button type='button' class='action' data-venta-plus='" +
                  i +
                  "' style='min-width:36px;background:#14532d'>+</button>" +
                  "<button type='button' class='action' data-venta-go='" +
                  i +
                  "' style='background:linear-gradient(135deg,#16a34a,#4ade80);color:#052e16;font-weight:900;padding:8px 12px'>Vender</button>" +
                  "<button type='button' class='action' data-venta-tomar='" +
                  i +
                  "' title='Descuenta stock sin ganancia' style='background:#7f1d1d;color:#fecaca;font-weight:900;padding:8px 12px'>Tomar</button>" +
                  "</div></div>"
                );
              })
              .join("");
            listaEl.querySelectorAll("[data-venta-plus]").forEach((b) => {
              b.onclick = () => {
                const i = Number(b.getAttribute("data-venta-plus"));
                const it = state.ventaSel[i];
                if (!it) return;
                const max = it.stock != null ? Number(it.stock) : 999;
                if (it.qty < max) it.qty += 1;
                renderSel();
              };
            });
            listaEl.querySelectorAll("[data-venta-minus]").forEach((b) => {
              b.onclick = () => {
                const i = Number(b.getAttribute("data-venta-minus"));
                const it = state.ventaSel[i];
                if (!it) return;
                it.qty = Math.max(1, it.qty - 1);
                renderSel();
              };
            });
            listaEl.querySelectorAll("[data-venta-go]").forEach((b) => {
              b.onclick = async () => {
                const i = Number(b.getAttribute("data-venta-go"));
                const it = state.ventaSel[i];
                if (!it) return;
                b.disabled = true;
                b.textContent = "Registrando…";
                b.style.background = "#16a34a";
                b.style.color = "#052e16";
                const card = listaEl.querySelector("[data-venta-i='" + i + "']");
                if (card) {
                  card.style.background = "#14532d";
                  card.style.borderColor = "#4ade80";
                  const st = document.createElement("div");
                  st.style.cssText = "grid-column:1/-1;padding:8px;text-align:center;font-weight:900;color:#bbf7d0";
                  st.textContent = "⏳ Registrando venta…";
                  card.appendChild(st);
                }
                try {
                  const r = await send({
                    action: "venta_directa_item",
                    descripcion: it.descripcion,
                    cantidad: it.qty,
                  });
                  if (r && r.error) throw new Error(r.error);
                  if (card) {
                    card.style.background = "#14532d";
                    card.innerHTML =
                      "<div style='padding:12px;text-align:center;color:#bbf7d0;font-weight:900'>✓ ENTREGADO · stock " +
                      (r.stock_despues != null ? r.stock_despues : "ok") +
                      "</div>";
                  }
                  setTimeout(() => {
                    state.ventaSel = state.ventaSel.filter((_, j) => j !== i);
                    renderSel();
                  }, 800);
                  try {
                    const lp = await send({ action: "client_list_products" });
                    if (lp && lp.products) {
                      state.account = state.account || {};
                      state.account.products = lp.products;
                    }
                  } catch (_) {}
                } catch (e) {
                  b.disabled = false;
                  b.textContent = "Vender";
                  if (log) {
                    log.innerHTML =
                      "<p class='message'>" + esc(e.message || String(e)) + "</p>";
                  }
                }
              };
            });
            listaEl.querySelectorAll("[data-venta-tomar]").forEach((b) => {
              b.onclick = async () => {
                const i = Number(b.getAttribute("data-venta-tomar"));
                const it = state.ventaSel[i];
                if (!it) return;
                const row = b.closest(".card") || b.closest("[data-venta-i]");
                b.disabled = true;
                b.textContent = "…";
                if (row) {
                  row.style.transition = "background .25s, border-color .25s";
                  row.style.background = "#7f1d1d";
                  row.style.border = "1px solid #ef4444";
                  let st = row.querySelector("[data-tomar-status]");
                  if (!st) {
                    st = document.createElement("div");
                    st.setAttribute("data-tomar-status", "");
                    st.style.cssText =
                      "grid-column:1/-1;width:100%;text-align:center;font-weight:900;color:#fecaca;padding:8px 0;letter-spacing:.04em";
                    row.appendChild(st);
                  }
                  st.textContent = "TOMANDO…";
                }
                try {
                  await new Promise((r) => setTimeout(r, 450));
                  const r = await send({
                    action: "toma_interna",
                    descripcion: it.descripcion,
                    producto: it.descripcion,
                    cantidad: it.qty,
                  });
                  state.ventaSel.splice(i, 1);
                  if (log)
                    log.innerHTML =
                      "<p class='message ok'>Stock descontado. Pérdida S/. " +
                      Number(r && r.perdida != null ? r.perdida : 0).toFixed(2) +
                      ". No pasa por pedidos pendientes.</p>";
                  try {
                    const lp = await send({ action: "client_list_products" });
                    if (lp && lp.products) {
                      state.account = state.account || {};
                      state.account.products = lp.products;
                    }
                  } catch (_) {}
                  renderSel();
                } catch (e) {
                  b.disabled = false;
                  b.textContent = "Tomar";
                  if (log)
                    log.innerHTML =
                      "<p class='message'>" + esc(e.message || String(e)) + "</p>";
                }
              };
            });
          };
          renderSel();
          const doBuscar = async () => {
            const q = ((input && input.value) || "").trim().toLowerCase();
            if (!q) return;
            let prods = state.account?.products || [];
            try {
              const lp = await send({ action: "client_list_products" });
              if (lp && lp.products) {
                prods = lp.products;
                state.account = state.account || {};
                state.account.products = prods;
              }
            } catch (_) {}
            const hits = prods.filter((p) => {
              const n = String(p.descripcion || p.nombre || "")
                .split("@@MOCKUP@@")[0]
                .toLowerCase();
              return n.includes(q);
            });
            hits.forEach((p) => {
              const name = String(p.descripcion || p.nombre || "").split("@@MOCKUP@@")[0];
              const key = String(p.id || name);
              if (state.ventaSel.some((x) => x.key === key || x.descripcion === name)) return;
              state.ventaSel.push({
                key,
                descripcion: name,
                precio: Number(p.precio || 0),
                stock: p.stock != null ? Number(p.stock) : null,
                qty: 1,
              });
            });
            if (!hits.length && log) {
              log.innerHTML =
                "<p class='message'>No hay productos con \"" + esc(q) + "\".</p>";
            }
            renderSel();
          };
          app.querySelector("#venta-buscar")?.addEventListener("click", () => void doBuscar());
          input?.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void doBuscar();
            }
          });
          app.querySelector("#venta-mic")?.addEventListener("click", () => {
            try {
              const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
              if (!SR) return;
              const rec = new SR();
              rec.lang = "es-PE";
              rec.onresult = (ev) => {
                if (input) input.value = ev.results[0][0].transcript;
                void doBuscar();
              };
              rec.start();
            } catch (_) {}
          });
        }

        if (state.accountTab === "carrito" && state.cartSub === "finanzas") {
          const box = app.querySelector("#finanzas-box");
          const renderFinanzas = (list) => {
            if (!box) return;
            const tab = state.finTab || "total";
            const desde = (app.querySelector("#fin-desde") || {}).value || "";
            const hasta = (app.querySelector("#fin-hasta") || {}).value || "";
            const q = String((app.querySelector("#fin-prod-q") || {}).value || "")
              .toLowerCase()
              .trim();
            let rows = (list || []).filter((p) => {
              const st = String(p.estado || "").toLowerCase();
              if (st.includes("cancel")) return false;
              const day = (p.cerrado_at || p.created_at || "").slice(0, 10);
              if (desde && day && day < desde) return false;
              if (hasta && day && day > hasta) return false;
              if (q) {
                const n = String(p.producto || "").toLowerCase();
                if (!n.includes(q)) return false;
              }
              return true;
            });
            if (!rows.length) {
              box.innerHTML = "<p class='message'>Sin datos para estos filtros.</p>";
              return;
            }
            const byProd = {};
            const byDay = {};
            let totalG = 0,
              totalGasto = 0,
              totalVenta = 0,
              totalPerdida = 0;
            rows.forEach((p) => {
              const prod = p.producto || "Producto";
              const total = Number(p.total || 0);
              const gasto = Number(p.costo || 0);
              const gan = Number(p.ganancia != null ? p.ganancia : total - gasto);
              const canal = String(p.canal || "").toLowerCase();
              const isToma = canal === "tomar" || (total <= 0 && gasto > 0);
              totalGasto += gasto;
              if (isToma) totalPerdida += gasto;
              else {
                totalG += gan;
                totalVenta += total;
              }
              if (!byProd[prod]) byProd[prod] = { cant: 0, venta: 0, gasto: 0, gan: 0, perdida: 0 };
              byProd[prod].cant += Number(p.cantidad || 1);
              if (isToma) byProd[prod].perdida += gasto;
              else {
                byProd[prod].venta += total;
                byProd[prod].gan += gan;
              }
              byProd[prod].gasto += gasto;
              const day = (p.cerrado_at || p.created_at || "").slice(0, 10) || "—";
              if (!byDay[day]) byDay[day] = { venta: 0, gasto: 0, gan: 0, perdida: 0, n: 0 };
              byDay[day].gasto += gasto;
              if (isToma) byDay[day].perdida += gasto;
              else {
                byDay[day].venta += total;
                byDay[day].gan += gan;
              }
              byDay[day].n += 1;
            });
            let html = "";
            if (tab === "total" || !tab) {
              html =
                "<div class='card' style='padding:14px;margin-bottom:10px;border:1px solid #ffffff18;background:#0b1220'>" +
                "<div style='display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #ffffff12'><span style='color:#93c5fd;font-weight:800'>Ventas</span><b style='color:#60a5fa;font-size:18px'>S/. " +
                totalVenta.toFixed(2) +
                "</b></div>" +
                "<div style='display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #ffffff12'><span style='color:#fdba74;font-weight:800'>Gasto operativo</span><b style='color:#fb923c;font-size:18px'>S/. " +
                totalGasto.toFixed(2) +
                "</b></div>" +
                "<div style='display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #ffffff12'><span style='color:#fca5a5;font-weight:800'>Pérdidas (sin venta)</span><b style='color:#f87171;font-size:18px'>S/. " +
                totalPerdida.toFixed(2) +
                "</b></div>" +
                "<div style='display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #ffffff12'><span style='color:#86efac;font-weight:800'>Ganancia neta</span><b style='color:#4ade80;font-size:20px'>S/. " +
                totalG.toFixed(2) +
                "</b></div>" +
                "<div style='display:flex;justify-content:space-between;align-items:center;padding:10px 0'><span style='color:#86efac;font-weight:800'>Movimientos</span><b style='color:#4ade80;font-size:18px'>" +
                rows.length +
                "</b></div></div>";
            }
            if (tab === "producto") {
              html += "<h4 style='margin:0 0 8px;font-size:14px'>Por producto</h4>";
              Object.keys(byProd)
                .sort()
                .forEach((k) => {
                  const x = byProd[k];
                  html +=
                    "<div class='card' style='padding:10px;margin-bottom:6px'><b>" +
                    esc(k) +
                    "</b><br><span style='font-size:12px'>Cant. " +
                    x.cant +
                    " · Venta S/. " +
                    x.venta.toFixed(2) +
                    " · Gasto S/. " +
                    x.gasto.toFixed(2) +
                    " · <span style='color:#4ade80'>Gan. S/. " +
                    x.gan.toFixed(2) +
                    "</span></span></div>";
                });
            }
            if (tab === "dia") {
              html += "<h4 style='margin:0 0 8px;font-size:14px'>Por día</h4>";
              Object.keys(byDay)
                .sort()
                .reverse()
                .forEach((d) => {
                  const x = byDay[d];
                  html +=
                    "<div class='card' style='padding:10px;margin-bottom:6px'><b>" +
                    esc(d) +
                    "</b> · " +
                    x.n +
                    " mov.<br><span style='font-size:12px'>Venta S/. " +
                    x.venta.toFixed(2) +
                    " · Gasto S/. " +
                    x.gasto.toFixed(2) +
                    " · <span style='color:#4ade80'>Gan. S/. " +
                    x.gan.toFixed(2) +
                    "</span></span></div>";
                });
            }
            box.innerHTML = html || "<p class='message'>Sin datos.</p>";
          };
          (async () => {
            if (!box) return;
            try {
              const r = await send({ action: "historial_list" });
              const list = r.historial || [];
              state._finanzasRows = list;
              renderFinanzas(list);
            } catch (e) {
              box.innerHTML =
                "<p class='message'>" + esc(e.message || String(e)) + "</p>";
            }
          })();
          app.querySelectorAll("[data-fin-tab]").forEach((btn) => {
            btn.onclick = () => {
              state.finTab = btn.getAttribute("data-fin-tab") || "total";
              app.querySelectorAll("[data-fin-tab]").forEach((x) => x.classList.remove("active"));
              btn.classList.add("active");
              renderFinanzas(state._finanzasRows || []);
            };
          });
          app.querySelector("#btn-filtrar-fin")?.addEventListener("click", () => {
            renderFinanzas(state._finanzasRows || []);
          });
          app.querySelector("#btn-pdf-finanzas")?.addEventListener("click", () => {
            const rows = state._finanzasRows || [];
            const w = window.open("", "_blank");
            if (!w) {
              void appAlert("Permite ventanas emergentes para exportar PDF");
              return;
            }
            const lines = rows
              .map(
                (p) =>
                  "<tr><td>" +
                  (p.producto || "") +
                  "</td><td>" +
                  (p.cantidad || 1) +
                  "</td><td>" +
                  Number(p.total || 0).toFixed(2) +
                  "</td><td>" +
                  Number(p.costo || 0).toFixed(2) +
                  "</td><td>" +
                  Number(p.ganancia != null ? p.ganancia : 0).toFixed(2) +
                  "</td><td>" +
                  (p.cerrado_at || p.created_at || "") +
                  "</td></tr>",
              )
              .join("");
            w.document.write(
              "<html><head><title>Finanzas</title><style>body{font-family:system-ui;padding:20px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px;font-size:12px}</style></head><body><h1>Finanzas WebPocket</h1><table><thead><tr><th>Producto</th><th>Cant</th><th>Venta</th><th>Gasto</th><th>Ganancia</th><th>Fecha</th></tr></thead><tbody>" +
                lines +
                "</tbody></table></body></html>",
            );
            w.document.close();
            setTimeout(() => w.print(), 400);
          });
        }


        app.querySelector("#products-form")?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const rows = [...form.querySelectorAll("[data-product-row]")];
          const maxP = 10 + Number(state.account?.client?.productos_extra_limite || 0);
          try {
            if (rows.length > maxP) throw new Error("Máximo " + maxP + " productos. Usa Adicionales.");
            showLoader("Guardando carrito…");
            const products = [];
            for (const row of rows) {
              const descripcion = (row.querySelector("[data-prod-name]")?.value || "").trim();
              if (!descripcion) continue;
              let foto = row.querySelector("[data-prod-foto-url]")?.value || "";
              const file = row.querySelector("[data-prod-foto]")?.files?.[0];
              if (file) {
                if (file.size > 15 * 1024 * 1024) throw new Error("Foto de producto supera 15 MB");
                const up = await send({
                  action: "client_upload",
                  kind: "producto",
                  fileData: await compressImageDataUrl(await readDataUrl(file), 800, 0.7),
                  fileName: "prod-" + Date.now() + "-" + (file.name || "foto.jpg"),
                  productPhoto: true,
                });
                foto = up.url || up.publicUrl || foto;
              }
              const isMock = !!row.querySelector("[data-prod-mockup]")?.checked;
              let descripcionFinal = descripcion;
              if (isMock) {
                const bases = [];
                const colors = [...row.querySelectorAll("[data-mock-color]")];
                const files = [...row.querySelectorAll("[data-mock-file]")];
                const urls = [...row.querySelectorAll("[data-mock-foto-url]")];
                for (let bi = 0; bi < 3; bi++) {
                  let bFoto = urls[bi]?.value || "";
                  const f = files[bi]?.files?.[0];
                  if (f) {
                    const up = await send({
                      action: "client_upload",
                      kind: "producto",
                      fileData: await compressImageDataUrl(await readDataUrl(f), 800, 0.7),
                      fileName: "mock-base-" + Date.now() + "-" + (f.name || "base.jpg"),
                      productPhoto: true,
                    });
                    bFoto = up.url || up.publicUrl || bFoto;
                  }
                  const col = (colors[bi]?.value || "").trim() || ["Negro", "Blanco", "Amarillo"][bi];
                  if (bFoto) bases.push({ color: col, foto: bFoto });
                }
                if (!bases.length) throw new Error("Mockup: sube al menos 1 plantilla de polo para " + descripcion);
                descripcionFinal = descripcion + "\n@@MOCKUP@@" + JSON.stringify({ bases });
              }
              const productOptions=(row.querySelector("[data-prod-options]")?.value||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean).slice(0,10);
              let finalMeta={}; try { const ix=String(descripcionFinal).indexOf("@@MOCKUP@@"); if(ix>=0) finalMeta=JSON.parse(String(descripcionFinal).slice(ix+10).trim()); } catch(_) {}
              finalMeta.opciones=productOptions;
              descripcionFinal=(productOptions.length||(Array.isArray(finalMeta.bases)&&finalMeta.bases.length))?descripcion+"\n@@MOCKUP@@"+JSON.stringify(finalMeta):descripcion;
              products.push({
                descripcion: descripcionFinal,
                nombre: descripcion,
                precio: Number(row.querySelector("[data-prod-price]")?.value || 0),
                precio_compra: Number(row.querySelector("[data-prod-cost]")?.value || 0),
                stock: Number(row.querySelector("[data-prod-stock]")?.value || 0),
                moneda: row.querySelector("[data-prod-moneda]")?.value || "PEN",
                foto,
              });
            }
            // fondo carrito
            let cartFondo = form.querySelector('[name="cartFondo"]')?.value || "";
            const bgFile = form.querySelector("[data-cart-bg-file]")?.files?.[0];
            if (bgFile) {
              const up = await send({
                action: "client_upload",
                kind: "producto",
                fileData: await compressImageDataUrl(await readDataUrl(bgFile), 1200, 0.75),
                fileName: "cart-bg-" + (bgFile.name || "fondo.jpg"),
                productPhoto: true,
              });
              cartFondo = up.url || up.publicUrl || cartFondo;
            }
            const cartFormato = form.querySelector('[name="cartFormato"]')?.value || "carrito_grilla";
            let prevExtra = {};
            try {
              const raw = state.account?.client?.estilo_marco || "";
              if (String(raw).startsWith("{")) prevExtra = JSON.parse(raw);
            } catch (_) {}
            prevExtra.cart_formato = cartFormato;
            prevExtra.cart_fondo = cartFondo;
            const ms = form.querySelector('[name="mostrarStock"]')?.value;
            prevExtra.mostrar_stock = ms !== "0";
            await send({ action: "client_save_products", products });
            await send({
              action: "client_save",
              profile: {
                estilo_marco: JSON.stringify(prevExtra),
                estilo_tarjetas: cartFormato,
              },
            });
            state.account = await send({ action: "client_get" });
                    try { bootPedidoAlerts(); } catch (_) {}
            hideLoader();
            await appAlert("Carrito guardado (" + products.length + " productos).");
            state.accountTab = "carrito";
            const body = app.querySelector("#account-body");
            if (body) {
              body.innerHTML = accountTab("carrito");
              bindAccountForms();
            }
          } catch (error) {
            hideLoader();
            await appAlert(error.message || "No se pudo guardar el carrito");
          }
        });

        // vista previa foto producto
        app.querySelectorAll("[data-prod-foto]").forEach((inp) => {
          inp.onchange = () => {
            const row = inp.closest("[data-product-row]");
            const file = inp.files?.[0];
            if (!row || !file) return;
            const url = URL.createObjectURL(file);
            const img = row.querySelector("[data-prod-preview]");
            const ph = row.querySelector("[data-prod-placeholder]");
            if (img) {
              img.src = url;
              img.style.display = "block";
            }
            if (ph) ph.style.display = "none";
          };
        });

        app
          .querySelector("#extra-form")
          ?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget),
              file = fd.get("receipt");
            try {
              showLoader("Enviando solicitud…");
              if (!file || !file.size) throw new Error("Sube el voucher / comprobante");
              const uploaded = await edge({
                action: "upload_receipt",
                fileData: await compressImageDataUrl(await readDataUrl(file), 900, 0.72),
                fileName: file.name,
              });
              const result = await send({
                action: "request_extra",
                type: fd.get("type"),
                receiptUrl: uploaded.url,
                comprobanteUrl: uploaded.url,
              });
              hideLoader();
              void appAlert("Solicitud enviada. El administrador la verá en su panel.");
            } catch (error) {
              hideLoader();
              void appAlert(error.message);
            }
          });
        app.querySelectorAll("[data-activate]").forEach((button) =>
          button.addEventListener("click", async () => {
            try {
              showLoader("Actualizando cliente…");
              await send({
                action: "admin_activate",
                codigoCliente: button.dataset.activate,
                active: button.dataset.active === "1",
              });
              state.account = await send({ action: "admin_get" });
              hideLoader();
              render();
            } catch (error) {
              hideLoader();
              void appAlert(error.message);
            }
          }),
        );
        app.querySelectorAll("[data-extra-approve]").forEach((button) =>
          button.addEventListener("click", async () => {
            try {
              showLoader("Aprobando servicio…");
              await send({
                action: "admin_approve_extra",
                codigoCliente: button.dataset.extraApprove,
                type: button.dataset.extraType,
              });
              state.account = await send({ action: "admin_get" });
              hideLoader();
              render();
            } catch (error) {
              hideLoader();
              void appAlert(error.message);
            }
          }),
        );
        app.querySelectorAll("[data-admin-video]").forEach((button) =>
          button.addEventListener("click", () => {
            const form = app.querySelector("#admin-video-form");
            form.classList.remove("hidden");
            form.elements.codigoCliente.value = button.dataset.adminVideo;
            form.scrollIntoView({ behavior: "smooth" });
          }),
        );
        app
          .querySelector("#admin-video-form")
          ?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget),
              file = fd.get("file");
            try {
              showLoader("Guardando video…");
              await send({
                action: "admin_video",
                codigoCliente: fd.get("codigoCliente"),
                fileData: await compressImageDataUrl(await readDataUrl(file), 900, 0.72),
                fileName: file.name,
              });
              hideLoader();
              void appAlert("Video aprobado guardado.");
            } catch (error) {
              hideLoader();
              void appAlert(error.message);
            }
          });
        app
          .querySelector("#plans-form")
          ?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget),
              list = (state.account?.plans || []).map((p) => ({
                ...p,
                precio_base: Number(fd.get(`base-${p.id}`)),
                precio_ia: Number(fd.get(`ia-${p.id}`)),
                precio_carrito: Number(fd.get(`cart-${p.id}`)),
                precio_producto_adicional: Number(fd.get(`product-${p.id}`)),
              }));
            try {
              showLoader("Guardando precios…");
              await send({ action: "admin_plans", plans: list });
              hideLoader();
              void appAlert("Precios guardados.");
            } catch (error) {
              hideLoader();
              void appAlert(error.message);
            }
          });
        }
        bindAccountForms();
        /* Delegación global: "Otro perfil" y dots siempre responden */
      pocket.addEventListener("click", (ev) => {
        const nextBtn = ev.target.closest("[data-next]");
        if (nextBtn) {
          ev.preventDefault();
          ev.stopPropagation();
          goProfile(state.index + 1);
          return;
        }
        const dot = ev.target.closest("[data-profile]");
        if (dot && dot.dataset.profile != null) {
          ev.preventDefault();
          ev.stopPropagation();
          goProfile(Number(dot.dataset.profile));
        }
      });
            }

      async function init() {
        showLoader("CARGANDO APLICACIÓN…");
        try {
          // Si hay sesión guardada de cliente, cargar cuenta y avisos
          try {
            if (
              state.auth &&
              (state.auth.session || state.auth.token) &&
              state.auth.role !== "admin"
            ) {
              try {
                state.account = await send({ action: "client_get" });
                state.panel = "account";
                state.accountTab = state.accountTab || "qr";
              } catch (e) {
                console.warn("[wp] restore session", e);
              }
              try {
                bootPedidoAlerts();
              } catch (_) {}
            }
          } catch (_) {}
          const content = await edge({ action: "public_content" });
          state.formats = content.formatos?.length
            ? content.formatos
            : FALLBACK_FORMATS;
          /* Clientes de Supabase solo si tienen nombre/negocio real.
             Si vienen vacíos (sale "WebPocket" y 01/01), usamos los 8 demos. */
          /* cv_admin solo muestra EJEMPLOS. Los perfiles reales de clientes son privados en cv_start/?perfil= */
          state.profiles = DEMOS;
          state.products = content.productos || [];
          state.questions = content.preguntas || [];
          state.links = content.enlaces || [];
          state.plans = content.planes || [];
          state.serviceOk = Boolean(content.ok);
          state.registroGratis = Boolean(content.registro_gratis);
          state.serviceIA = Boolean(content.ia);
          state.index = 0;
          render();
        } catch (error) {
          state.formats = FALLBACK_FORMATS;
          state.profiles = DEMOS;
          state.serviceOk = false;
          state.serviceIA = false;
          state.index = 0;
          setNotice(error.message, "error");
          render();
        } finally {
          setTimeout(hideLoader, 400);
        }
      }
      init();


// --- DETECTOR DE PEDIDO NUEVO AL ABRIR LA APP ---
// Si el Service Worker avisa que se tocó la notificación
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data && event.data.action === 'play_audio_pedido') {
      // Esperamos un momento a que cargue el panel y disparamos el audio
      setTimeout(() => {
        if (typeof playPedidoBeep === "function") playPedidoBeep();
      }, 1500);
    }
  });
}

// Si la app se abrió desde la notificación con ?pedido_nuevo=1
if (window.location.search.includes("pedido_nuevo=1")) {
  setTimeout(() => {
    if (typeof playPedidoBeep === "function") playPedidoBeep();
    // Limpiamos la URL para que no suene cada vez que refresquen
    window.history.replaceState({}, document.title, window.location.pathname);
  }, 2000);
}








