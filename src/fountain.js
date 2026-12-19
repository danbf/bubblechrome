// Fountain motion adapted from the local BubbleFeed implementation.
globalThis.BubblechromeFountain = class {
  constructor(stage, bubbles, createReplacement, replacementArticles = null) {
    this.stage = stage;
    this.bubbles = bubbles.slice(0, 50);
    this.createReplacement = createReplacement;
    this.replacementArticles = replacementArticles;
    this.nextArticleIndex = this.bubbles.length;
    this.particles = [];
    this.pending = [];
    this.spawnInterval = 3500;
    this.nextSpawnTime = this.spawnInterval;
    this.frame = null;
    this.lastTime = null;
    this.elapsed = 0;
    this.focused = false;
    this.suspended = false;
    this.previewOpen = false;
    this.previewBubble = null;
    this.drag = null;
    this.motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.onMotionChange = () => this.reset();
    this.onResize = () => this.reset();
    this.onVisibilityChange = () => {
      if (document.hidden) {
        this.suspended = true;
        this.stop();
      } else {
        this.resume();
      }
    };
    this.onWindowFocus = () => this.resume();
    this.onPageShow = () => this.resume();
    this.onFocus = () => {};
    this.onBlur = () => {};
    this.onPointerDown = this.pointerDown.bind(this);
    this.onPointerMove = this.pointerMove.bind(this);
    this.onPointerUp = this.pointerUp.bind(this);
    for (const bubble of stage.querySelectorAll(".bubble")) {
      if (!this.bubbles.includes(bubble)) bubble.remove();
    }
    this.onLostPointerCapture = (event) => {
      if (this.drag?.pointerId === event.pointerId && this.drag.particle.element === event.currentTarget) {
        this.cancelDrag();
      }
    };
    this.tick = this.tick.bind(this);

    this.motion.addEventListener("change", this.onMotionChange);
    window.addEventListener("resize", this.onResize);
    window.addEventListener("focus", this.onWindowFocus);
    window.addEventListener("pageshow", this.onPageShow);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    for (const bubble of this.bubbles) {
      this.bindBubble(bubble);
    }
    stage.addEventListener("focusin", this.onFocus);
    stage.addEventListener("focusout", this.onBlur);
    this.reset();
  }

  createBars() {
    for (const bar of this.stage.querySelectorAll(".platform")) bar.remove();
    const width = this.stage.clientWidth;
    const height = this.stage.clientHeight;
    if (!width || !height) return;
    const isMobile = width <= 768;
    const isExtraSmall = width <= 480;
    const count = isMobile ? (isExtraSmall ? 4 : 6) : 5 + Math.floor(Math.random() * 3);
    const padding = Math.min(isMobile ? 10 : 50, width / 4);
    const barHeight = Math.min(isMobile ? 25 : 35, height);

    for (let i = 0; i < count; i++) {
      const barWidth = Math.min(width - padding * 2,
        isMobile ? 50 + Math.random() * 100 : 100 + Math.random() * 200);
      const bar = document.createElement("div");
      bar.className = "platform";
      bar.setAttribute("aria-hidden", "true");
      bar.style.left = `${padding + Math.random() * Math.max(0, width - barWidth - padding * 2)}px`;
      bar.style.top = `${Math.max(0, Math.min(height - barHeight,
        150 + i * (height - 300) / count + Math.random() * 100))}px`;
      bar.style.width = `${barWidth}px`;
      bar.style.height = `${barHeight}px`;
      bar.style.backgroundColor = `#${Math.floor(Math.random() * 16777216).toString(16).padStart(6, "0")}`;
      this.stage.insertBefore(bar, this.stage.firstChild);
    }
  }

  reset() {
    this.stop();
    this.cancelDrag();
    while (this.pending.length) this.spawnReplacement();
    this.elapsed = 0;
    const width = this.stage.clientWidth;
    this.spawnInterval = width <= 480 ? 5000 : (width <= 768 ? 4000 : 3500);
    this.nextSpawnTime = this.spawnInterval;
    this.stage.classList.toggle("reduced-motion", this.motion.matches);
    this.createBars();
    if (this.motion.matches) {
      this.particles = this.bubbles.map((bubble, index) => {
        bubble.style.removeProperty("width");
        bubble.style.removeProperty("height");
        bubble.style.removeProperty("transform");
        bubble.style.removeProperty("visibility");
        bubble.removeAttribute("tabindex");
        return { element: bubble, index, active: true, dragging: false };
      });
      return;
    }

    const height = this.stage.clientHeight;
    if (!width || !height) return;
    const isMobile = width <= 768;
    const minRadius = width <= 480 ? 35 : (isMobile ? 38 : 40);
    const maxRadius = width <= 480 ? 45 : (isMobile ? 50 : 60);
    this.particles = this.bubbles.map((element, index) => {
      const radius = Math.min(width / 2, height / 2, minRadius + Math.random() * (maxRadius - minRadius));
      element.style.width = `${radius * 2}px`;
      element.style.height = `${radius * 2}px`;
      element.style.visibility = "hidden";
      element.tabIndex = -1;
      const particle = { element, radius, index, active: false, dragging: false };
      this.launch(particle);
      return particle;
    });
    this.start();
  }

  launch(particle) {
    const isMobile = this.stage.clientWidth <= 768;
    const angle = -60 + (Math.random() - 0.5) * 40;
    const speed = 16 + Math.random() * 8;
    particle.x = Math.min(this.stage.clientWidth - particle.radius, isMobile ? 40 : 80);
    particle.x = Math.max(particle.radius, particle.x);
    particle.y = Math.max(particle.radius, this.stage.clientHeight - (isMobile ? 80 : 120));
    particle.vx = Math.cos(angle * Math.PI / 180) * speed;
    particle.vy = Math.sin(angle * Math.PI / 180) * speed;
    particle.initialVelocity = { vx: particle.vx, vy: particle.vy };
    particle.spawnTime = this.elapsed;
  }

  resume() {
    this.suspended = false;
    this.focused = false;
    this.lastTime = null;
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.start();
  }

  start() {
    if (this.suspended || document.hidden || this.motion.matches ||
        (!this.particles.length && !this.pending.length)) return;
    if (this.frame === null) {
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  stop() {
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.lastTime = null;
  }

  tick(time) {
    this.frame = null;
    if (document.hidden || this.suspended) {
      this.suspended = true;
      return;
    }
    if (this.lastTime !== null && (!this.focused || this.previewOpen)) {
      const delta = Math.min(time - this.lastTime, 32);
      this.elapsed += delta;
      if (this.elapsed >= this.nextSpawnTime) {
        this.spawnBatch();
        this.nextSpawnTime = this.elapsed + this.spawnInterval;
      }
      for (const particle of this.particles) {
        if (!particle.active && this.elapsed >= particle.index * 130) {
          particle.active = true;
          this.launch(particle);
          particle.element.style.visibility = "visible";
          particle.element.removeAttribute("tabindex");
        }
      }
      this.step(delta / (1000 / 60));
      this.draw();
    }
    this.lastTime = time;
    this.start();
  }

  step(scale) {
    const GRAVITY = 0.3;
    const BOUNCE = 0.7;
    const FRICTION = 0.99;
    const width = this.stage.clientWidth;
    const height = this.stage.clientHeight;
    const bars = Array.from(this.stage.querySelectorAll(".platform"), (element) => ({
      x: element.offsetLeft, y: element.offsetTop,
      width: element.offsetWidth, height: element.offsetHeight
    }));
    const active = this.particles.filter((bubble) => bubble.active);

    for (const bubble of active) {
      if (bubble.dragging) continue;

      // BubbleFeed preserves the initial upward velocity for the first second.
      if (this.elapsed - bubble.spawnTime < 1000) {
        const minUpwardVelocity = bubble.initialVelocity.vy * 0.85;
        if (bubble.vy > minUpwardVelocity) bubble.vy = minUpwardVelocity;
      }
      bubble.vy += GRAVITY * scale;
      bubble.vx *= FRICTION ** scale;
      bubble.vy *= FRICTION ** scale;
      bubble.x += bubble.vx * scale;
      bubble.y += bubble.vy * scale;

      if (bubble.x - bubble.radius < 0) {
        bubble.vx *= -BOUNCE;
        bubble.x = bubble.radius;
      }
      if (bubble.x + bubble.radius > width) {
        if (bubble.y + bubble.radius > height * 0.9375 && !this.isProtected(bubble)) {
          this.removeBubble(bubble);
          continue;
        }
        bubble.vx *= -BOUNCE;
        bubble.x = width - bubble.radius;
      }
      for (const bar of bars) {
        const closestX = Math.max(bar.x, Math.min(bubble.x, bar.x + bar.width));
        const closestY = Math.max(bar.y, Math.min(bubble.y, bar.y + bar.height));
        const distanceX = bubble.x - closestX;
        const distanceY = bubble.y - closestY;
        const distanceSquared = distanceX * distanceX + distanceY * distanceY;
        if (distanceSquared < bubble.radius * bubble.radius) {
          const overlap = bubble.radius - Math.sqrt(distanceSquared);
          if (Math.abs(distanceY) > Math.abs(distanceX)) {
            if (bubble.y < bar.y + bar.height / 2) {
              bubble.y -= overlap;
              bubble.vy = Math.abs(bubble.vy) * -BOUNCE;
              bubble.vx *= 0.95;
            } else {
              bubble.y += overlap;
              bubble.vy = -Math.abs(bubble.vy) * BOUNCE;
              bubble.vx += (Math.random() - 0.5) * 2;
            }
          } else if (bubble.x < bar.x + bar.width / 2) {
            bubble.x -= overlap;
            bubble.vx = Math.abs(bubble.vx) * -BOUNCE;
          } else {
            bubble.x += overlap;
            bubble.vx = Math.abs(bubble.vx) * BOUNCE;
          }
        }
      }
      if (bubble.y + bubble.radius > height) {
        bubble.vy *= -BOUNCE;
        bubble.y = height - bubble.radius;
        bubble.vx *= 0.95;
      }
      if (bubble.y - bubble.radius < 0) {
        bubble.vy *= -BOUNCE;
        bubble.y = bubble.radius;
      }
    }

    const remaining = active.filter((bubble) => !bubble.removed);
    for (let i = 0; i < remaining.length; i++) {
      for (let j = i + 1; j < remaining.length; j++) {
        const b1 = remaining[i];
        const b2 = remaining[j];
        const dx = b2.x - b1.x;
        const dy = b2.y - b1.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const minDist = b1.radius + b2.radius;
        if (distance >= minDist) continue;

        const drag = b1.dragging ? b1 : (b2.dragging ? b2 : null);
        const direction = b1 === drag ? 1 : -1;
        const angle = distance === 0 && drag && this.drag
          ? Math.atan2(this.drag.collisionY * direction, this.drag.collisionX * direction)
          : Math.atan2(dy, dx);
        const overlap = minDist - distance;
        if (drag) {
          const other = b1 === drag ? b2 : b1;
          const nx = Math.cos(angle) * direction;
          const ny = Math.sin(angle) * direction;
          other.x += nx * overlap;
          other.y += ny * overlap;
          const movement = this.drag
            ? this.drag.collisionX * nx + this.drag.collisionY * ny : 0;
          const impulse = Math.min(8, Math.max(0, movement) * 0.5);
          other.vx += nx * impulse;
          other.vy += ny * impulse;
          continue;
        }
        const b1IsNew = this.elapsed - b1.spawnTime < 1000;
        const b2IsNew = this.elapsed - b2.spawnTime < 1000;
        if (b1IsNew && !b2IsNew) {
          b2.x += Math.cos(angle) * overlap;
          b2.y += Math.sin(angle) * overlap;
          b2.vx += Math.cos(angle) * 8;
          b2.vy += Math.sin(angle) * 8;
        } else if (b2IsNew && !b1IsNew) {
          b1.x -= Math.cos(angle) * overlap;
          b1.y -= Math.sin(angle) * overlap;
          b1.vx -= Math.cos(angle) * 8;
          b1.vy -= Math.sin(angle) * 8;
        } else {
          const separateX = Math.cos(angle) * overlap / 2;
          const separateY = Math.sin(angle) * overlap / 2;
          b1.x -= separateX;
          b1.y -= separateY;
          b2.x += separateX;
          b2.y += separateY;
          if (!b1IsNew && !b2IsNew) {
            const relVelX = b1.vx - b2.vx;
            const relVelY = b1.vy - b2.vy;
            const impactVel = relVelX * Math.cos(angle) + relVelY * Math.sin(angle);
            if (impactVel > 0) {
              b1.vx -= impactVel * Math.cos(angle) * BOUNCE;
              b1.vy -= impactVel * Math.sin(angle) * BOUNCE;
              b2.vx += impactVel * Math.cos(angle) * BOUNCE;
              b2.vy += impactVel * Math.sin(angle) * BOUNCE;
            }
          }
        }
      }
    }
    for (const bubble of remaining) {
      bubble.x = Math.max(bubble.radius, Math.min(width - bubble.radius, bubble.x));
      bubble.y = Math.max(bubble.radius, Math.min(height - bubble.radius, bubble.y));
    }
    if (this.drag) {
      this.drag.collisionX = 0;
      this.drag.collisionY = 0;
    }
  }

  bindBubble(bubble) {
    bubble.addEventListener("pointerdown", this.onPointerDown);
    bubble.addEventListener("pointermove", this.onPointerMove);
    bubble.addEventListener("pointerup", this.onPointerUp);
    bubble.addEventListener("pointercancel", this.onPointerUp);
    bubble.addEventListener("lostpointercapture", this.onLostPointerCapture);
  }

  unbindBubble(bubble) {
    bubble.removeEventListener("pointerdown", this.onPointerDown);
    bubble.removeEventListener("pointermove", this.onPointerMove);
    bubble.removeEventListener("pointerup", this.onPointerUp);
    bubble.removeEventListener("pointercancel", this.onPointerUp);
    bubble.removeEventListener("lostpointercapture", this.onLostPointerCapture);
  }

  removeBubble(particle) {
    particle.removed = true;
    this.unbindBubble(particle.element);
    particle.element.remove();
    this.bubbles.splice(this.bubbles.indexOf(particle.element), 1);
    this.particles.splice(this.particles.indexOf(particle), 1);
    this.pending.push(particle);
  }

  isProtected(particle) {
    return particle.element === this.previewBubble ||
      particle.element === this.stage.getRootNode().activeElement;
  }

  spawnBatch() {
    const batchSize = Math.floor(Math.random() * 5) + 1;
    const candidates = this.particles.filter((particle) =>
      particle.active && !particle.dragging && !this.isProtected(particle));
    for (let i = 0; i < batchSize; i++) {
      if (!this.pending.length) {
        if (!candidates.length) break;
        const index = Math.floor(Math.random() * candidates.length);
        this.removeBubble(candidates.splice(index, 1)[0]);
      }
      this.spawnReplacement();
    }
  }

  feedOne() {
    const candidates = this.particles.filter((particle) =>
      particle.active && !particle.dragging && !this.isProtected(particle));
    if (!this.pending.length) {
      if (!candidates.length) return;
      const index = Math.floor(Math.random() * candidates.length);
      this.removeBubble(candidates[index]);
    }
    this.spawnReplacement();
    this.start();
  }

  spawnReplacement() {
    const old = this.pending.shift();
    let element;
    if (this.replacementArticles?.length) {
      const article = this.replacementArticles[this.nextArticleIndex % this.replacementArticles.length];
      this.nextArticleIndex++;
      element = this.createReplacement(old.element, article);
    } else {
      element = this.createReplacement(old.element);
    }
    const particle = { element, radius: old.radius, index: old.index, active: true, dragging: false };
    if (!this.motion.matches) {
      element.style.width = `${particle.radius * 2}px`;
      element.style.height = `${particle.radius * 2}px`;
    }
    this.bindBubble(element);
    const following = this.particles.find((item) => item.index > particle.index);
    const position = following ? this.bubbles.indexOf(following.element) : this.bubbles.length;
    this.bubbles.splice(position, 0, element);
    this.particles.push(particle);
    this.particles.sort((a, b) => a.index - b.index);
    this.stage.insertBefore(element, following ? following.element : null);
    if (!this.motion.matches) this.launch(particle);
  }

  pointerDown(event) {
    if (this.motion.matches || event.button !== 0 || !event.isPrimary || this.drag) return;
    const particle = this.particles.find((item) => item.element === event.currentTarget);
    if (!particle) return;
    this.drag = {
      particle, startX: event.clientX, startY: event.clientY,
      x: particle.x, y: particle.y, lastX: event.clientX, lastY: event.clientY,
      deltaX: 0, deltaY: 0, collisionX: 0, collisionY: 0, moved: false, pointerId: event.pointerId,
      pointerType: event.pointerType, startTime: event.timeStamp
    };
    particle.dragging = true;
    particle.element.classList.add("dragging");
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  pointerMove(event) {
    if (!this.drag || this.drag.particle.element !== event.currentTarget ||
        this.drag.pointerId !== event.pointerId) return;
    const drag = this.drag;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.hypot(dx, dy) >= 10) {
      drag.moved = true;
      if (drag.particle.element.getRootNode().activeElement === drag.particle.element) {
        drag.particle.element.blur();
      }
    }
    drag.deltaX = event.clientX - drag.lastX;
    drag.deltaY = event.clientY - drag.lastY;
    const previousX = drag.particle.x;
    const previousY = drag.particle.y;
    drag.particle.x = Math.max(drag.particle.radius,
      Math.min(this.stage.clientWidth - drag.particle.radius, drag.x + dx));
    drag.particle.y = Math.max(drag.particle.radius,
      Math.min(this.stage.clientHeight - drag.particle.radius, drag.y + dy));
    drag.collisionX += drag.particle.x - previousX;
    drag.collisionY += drag.particle.y - previousY;
    this.draw();
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
  }

  pointerUp(event) {
    if (!this.drag || this.drag.particle.element !== event.currentTarget ||
        this.drag.pointerId !== event.pointerId) return;
    const drag = this.drag;
    const isClick = !drag.moved && event.timeStamp - drag.startTime < 200;
    if (event.type === "pointerup" && isClick) {
      drag.particle.vy = -10;
      drag.particle.vx = (Math.random() - 0.5) * 5;
    } else {
      const scale = drag.pointerType === "touch" ? 0.3 : 0.5;
      drag.particle.vx = drag.pointerType === "touch"
        ? (event.clientX - drag.startX) * scale : drag.deltaX * scale;
      drag.particle.vy = drag.pointerType === "touch"
        ? (event.clientY - drag.startY) * scale : drag.deltaY * scale;
      if (drag.particle.element.getRootNode().activeElement === drag.particle.element) {
        drag.particle.element.blur();
      }
    }
    this.cancelDrag();
    if (!isClick && event.type === "pointerup") {
      event.preventDefault();
      const element = event.currentTarget;
      const suppressClick = (click) => {
        click.preventDefault();
        element.removeEventListener("click", suppressClick, true);
      };
      element.addEventListener("click", suppressClick, true);
      setTimeout(() => element.removeEventListener("click", suppressClick, true), 500);
    }
  }

  cancelDrag() {
    if (!this.drag) return;
    const { particle, pointerId } = this.drag;
    this.drag = null;
    particle.dragging = false;
    particle.element.classList.remove("dragging");
    if (particle.element.hasPointerCapture(pointerId)) particle.element.releasePointerCapture(pointerId);
  }

  draw() {
    for (const particle of this.particles) {
      if (particle.active) {
        particle.element.style.transform =
          `translate(${particle.x - particle.radius}px, ${particle.y - particle.radius}px)`;
      }
    }
  }

  destroy() {
    this.stop();
    this.cancelDrag();
    this.motion.removeEventListener("change", this.onMotionChange);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("focus", this.onWindowFocus);
    window.removeEventListener("pageshow", this.onPageShow);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    for (const bubble of this.bubbles) {
      this.unbindBubble(bubble);
    }
    this.stage.removeEventListener("focusin", this.onFocus);
    this.stage.removeEventListener("focusout", this.onBlur);
  }
};
