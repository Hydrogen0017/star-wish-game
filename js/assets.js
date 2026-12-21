class PixelArt {
  static LOGICAL_WIDTH = 960;
  static LOGICAL_HEIGHT = 640;

  static images = {};
  static imagesLoaded = false;
  static loadPromise = null;
  static fallbackStars = null;

  static IMAGE_PATHS = {
    girlFace: 'img/faces/girl_face.png',
    boyFace: 'img/faces/boy_face.png',
    gyxDadFace: 'img/faces/gyx_dad.png',
    gyxMomFace: 'img/faces/gyx_mom.png',
    teacherFace: 'img/faces/teacher.png',
    sfwDadFace: 'img/faces/sfw_dad.png',
    sfwMomFace: 'img/faces/sfw_mom.png',
    classroom: 'img/scenes/classroom.png',
    bedroom: 'img/scenes/bedroom.png',
    nightMarket: 'img/scenes/night_market.png',
    highSchool: 'img/scenes/high_school.png',
    university: 'img/scenes/university.png',
    trainStation: 'img/scenes/train_station.png',
    park: 'img/scenes/park.png',
    suzhouGarden: 'img/scenes/suzhou_garden.png',
    nanjing: 'img/scenes/nanjing.png',
    xuanwuLake: 'img/scenes/xuanwu_lake.png',
    bank: 'img/scenes/bank.png',
    home: 'img/scenes/home.png',
    diningTable: 'img/scenes/dining_table.png',
    graduation: 'img/scenes/graduation.png',
    summerRoom: 'img/scenes/summer_room.png',
    onlineClass: 'img/scenes/online_class.png',
    travelStart: 'img/scenes/travel_start.png',
    foodHotpot: 'img/scenes/food_hotpot.png',
    foodBbq: 'img/scenes/food_bbq.png',
    foodTea: 'img/scenes/food_tea.png',
    foodDessert: 'img/scenes/food_dessert.png',
    boyWorkplace: 'img/scenes/boy_workplace.png',
    giftShopping: 'img/scenes/gift_shopping.png',
    romanticEnding: 'img/scenes/romantic_ending.png',
    starJar: 'img/props/star_jar.png',
    drone: 'img/props/drone.png'
  };

  static PHONE_MESSAGES = [
    { speaker: '申玮玮', text: '在吗？' },
    { speaker: '我', text: '在的，怎么了？' },
    { speaker: '申玮玮', text: '我喜欢你！从第一次见到你就喜欢上你了！' },
    { speaker: '申玮玮', text: '你愿意做我的女朋友吗？' },
    { speaker: '我', text: '申玮玮，我...' },
    { speaker: '我', text: '谢谢你的心意，但是我现在想以学习为重...' },
    { speaker: '申玮玮', text: '...我明白了。没关系，我会等你的。' }
  ];

  static loadImages(onProgress) {
    if (this.imagesLoaded) {
      return Promise.resolve(this.images);
    }
    if (this.loadPromise) {
      return this.loadPromise;
    }

    const entries = Object.entries(this.IMAGE_PATHS);
    const total = entries.length;
    let loaded = 0;

    this.loadPromise = Promise.all(
      entries.map(([key, path]) => new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';

        const finish = () => {
          loaded++;
          if (typeof onProgress === 'function') {
            onProgress(loaded / total, loaded, total);
          }
          resolve();
        };

        img.onload = () => {
          this.images[key] = img;
          if (typeof img.decode === 'function') {
            img.decode().catch(() => {}).finally(finish);
          } else {
            finish();
          }
        };

        img.onerror = (e) => {
          console.warn(`Failed to load ${path}`, e);
          finish();
        };

        img.src = path;
      }))
    ).then(() => {
      this.imagesLoaded = true;
      return this.images;
    });

    return this.loadPromise;
  }

  /**
   * Single source of truth for mapping a speaker name to its face asset.
   */
  static getFaceInfo(speaker) {
    const sp = speaker || '';
    if (sp === '我' || sp.includes('昕') || sp.includes('女主')) {
      return { key: 'girlFace', img: this.images.girlFace || null, flip: false };
    }
    if (sp === '申玮玮' || sp === '他' || sp.includes('玮玮') || sp.includes('男主')) {
      return { key: 'boyFace', img: this.images.boyFace || null, flip: true };
    }
    if (sp.includes('老师') || sp.includes('教师')) {
      return { key: 'teacherFace', img: this.images.teacherFace || null, flip: false };
    }
    if (sp.includes('申爸') || (sp.includes('申') && sp.includes('爸爸'))) {
      return { key: 'sfwDadFace', img: this.images.sfwDadFace || null, flip: false };
    }
    if (sp.includes('申妈') || (sp.includes('申') && sp.includes('妈妈'))) {
      return { key: 'sfwMomFace', img: this.images.sfwMomFace || null, flip: false };
    }
    if (sp.includes('昕宝爸爸') || sp === '昕爸' || sp === '爸爸' || (sp.includes('爸爸') && sp.includes('昕'))) {
      return { key: 'gyxDadFace', img: this.images.gyxDadFace || null, flip: false };
    }
    if (sp.includes('昕宝妈妈') || sp === '昕妈' || sp === '妈妈' || (sp.includes('妈妈') && sp.includes('昕'))) {
      return { key: 'gyxMomFace', img: this.images.gyxMomFace || null, flip: false };
    }
    return { key: null, img: null, flip: false };
  }

  /**
   * Draw an image covering the target rectangle without stretching/distortion.
   */
  static drawImageCover(ctx, img, x = 0, y = 0, targetW = this.LOGICAL_WIDTH, targetH = this.LOGICAL_HEIGHT, anchorY = 0.5) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) {
      ctx.drawImage(img, x, y, targetW, targetH);
      return;
    }

    const scale = Math.max(targetW / iw, targetH / ih);
    const sw = targetW / scale;
    const sh = targetH / scale;
    const sx = (iw - sw) * 0.5;
    const sy = Math.max(0, Math.min(ih - sh, (ih - sh) * anchorY));

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, x, y, targetW, targetH);
    ctx.restore();
  }

  static drawBackground(ctx, imageKey, anchorY = 0.48) {
    const img = this.images[imageKey];
    if (img) {
      this.drawImageCover(ctx, img, 0, 0, this.LOGICAL_WIDTH, this.LOGICAL_HEIGHT, anchorY);
    } else {
      const gradient = ctx.createLinearGradient(0, 0, 0, this.LOGICAL_HEIGHT);
      gradient.addColorStop(0, '#2a223d');
      gradient.addColorStop(1, '#1a1628');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, this.LOGICAL_WIDTH, this.LOGICAL_HEIGHT);
    }
  }

  static drawFace(ctx, speaker, x, y, size = 100) {
    const { img, flip } = this.getFaceInfo(speaker);
    if (!img) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (flip) {
      ctx.translate(x + size, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, size, size);
    } else {
      ctx.drawImage(img, x, y, size, size);
    }
    ctx.restore();
  }

  static drawGirl(ctx, x, y, scale = 3) {
    if (this.images.girlFace) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.images.girlFace, x - 50 * scale, y - 100 * scale, 100 * scale, 100 * scale);
      ctx.restore();
    } else {
      ctx.fillStyle = '#ffb6c1';
      ctx.beginPath();
      ctx.arc(x, y - 60, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffc0cb';
      ctx.fillRect(x - 20, y - 35, 40, 70);
    }
  }

  static drawBoy(ctx, x, y, scale = 3) {
    if (this.images.boyFace) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.images.boyFace, x - 50 * scale, y - 100 * scale, 100 * scale, 100 * scale);
      ctx.restore();
    } else {
      ctx.fillStyle = '#87ceeb';
      ctx.beginPath();
      ctx.arc(x, y - 60, 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b0c4de';
      ctx.fillRect(x - 20, y - 35, 40, 70);
    }
  }

  static drawGirlLying(ctx, x, y, scale = 2) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 2);
    if (this.images.girlFace) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.images.girlFace, -50 * scale, -50 * scale, 100 * scale, 100 * scale);
    }
    ctx.restore();
  }

  static drawClassroom(ctx) { this.drawBackground(ctx, 'classroom', 0.45); }
  static drawBedroom(ctx) { this.drawBackground(ctx, 'bedroom', 0.45); }
  static drawNightMarket(ctx) { this.drawBackground(ctx, 'nightMarket', 0.45); }
  static drawHighSchool(ctx) { this.drawBackground(ctx, 'highSchool', 0.4); }
  static drawUniversity(ctx) { this.drawBackground(ctx, 'university', 0.42); }
  static drawTrainStation(ctx) { this.drawBackground(ctx, 'trainStation', 0.45); }
  static drawPark(ctx) { this.drawBackground(ctx, 'park', 0.42); }
  static drawSuzhou(ctx) { this.drawBackground(ctx, 'suzhouGarden', 0.5); }
  static drawNanjing(ctx) { this.drawBackground(ctx, 'nanjing', 0.45); }
  static drawXuanwuLake(ctx) { this.drawBackground(ctx, 'xuanwuLake', 0.5); }
  static drawOffice(ctx) { this.drawBackground(ctx, 'bank', 0.45); }
  static drawHome(ctx) { this.drawBackground(ctx, 'home', 0.48); }
  static drawDiningTable(ctx) { this.drawBackground(ctx, 'diningTable', 0.5); }
  static drawSummerRoom(ctx) { this.drawBackground(ctx, 'summerRoom', 0.45); }
  static drawOnlineClass(ctx) { this.drawBackground(ctx, 'onlineClass', 0.45); }
  static drawTravelStart(ctx) { this.drawBackground(ctx, 'travelStart', 0.45); }

  static drawBoyWorkplace(ctx) {
    if (this.images.boyWorkplace) {
      this.drawBackground(ctx, 'boyWorkplace', 0.48);
    } else {
      ctx.fillStyle = '#f5f5f5';
      ctx.fillRect(0, 0, this.LOGICAL_WIDTH, this.LOGICAL_HEIGHT);
      ctx.fillStyle = '#333';
      ctx.fillRect(300, 200, 360, 200);
      ctx.fillStyle = '#87ceeb';
      ctx.fillRect(320, 220, 320, 160);
    }
  }

  static drawGiftShopping(ctx) {
    if (this.images.giftShopping) {
      this.drawBackground(ctx, 'giftShopping', 0.48);
    } else {
      ctx.fillStyle = '#fff5ee';
      ctx.fillRect(0, 0, this.LOGICAL_WIDTH, this.LOGICAL_HEIGHT);
      ctx.fillStyle = '#8b4513';
      ctx.fillRect(200, 150, 560, 300);
      ctx.fillStyle = '#228b22';
      ctx.fillRect(250, 200, 100, 150);
      ctx.fillRect(450, 200, 100, 150);
    }
  }

  static drawRomanticEnding(ctx) {
    if (this.images.romanticEnding) {
      this.drawBackground(ctx, 'romanticEnding', 0.5);
    } else {
      const gradient = ctx.createLinearGradient(0, 0, 0, this.LOGICAL_HEIGHT);
      gradient.addColorStop(0, '#1a1a2e');
      gradient.addColorStop(0.5, '#16213e');
      gradient.addColorStop(1, '#0f3460');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, this.LOGICAL_WIDTH, this.LOGICAL_HEIGHT);

      if (!this.fallbackStars) {
        this.fallbackStars = Array.from({ length: 50 }, () => ({
          x: Math.random() * this.LOGICAL_WIDTH,
          y: Math.random() * 300,
          r: Math.random() * 2 + 1
        }));
      }
      ctx.fillStyle = '#fff';
      for (const s of this.fallbackStars) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  static drawGraduation(ctx) {
    if (this.images.graduation) {
      this.drawBackground(ctx, 'graduation', 0.45);
    } else {
      const gradient = ctx.createLinearGradient(0, 0, 0, this.LOGICAL_HEIGHT);
      gradient.addColorStop(0, '#e3f2fd');
      gradient.addColorStop(1, '#bbdefb');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, this.LOGICAL_WIDTH, this.LOGICAL_HEIGHT);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 52px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('毕业快乐', 480, 300);
      ctx.font = '24px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('🎓 恭喜毕业！🎓', 480, 360);
    }
  }

  static drawFoodScene(ctx, foodIndex = 0) {
    const foodKeys = ['foodHotpot', 'foodBbq', 'foodTea', 'foodDessert'];
    const key = foodKeys[((foodIndex % 4) + 4) % 4];
    if (this.images[key]) {
      this.drawBackground(ctx, key, 0.5);
    } else {
      const colors = ['#ffebee', '#e8f5e9', '#fff3e0', '#f3e5f5'];
      ctx.fillStyle = colors[foodIndex % colors.length];
      ctx.fillRect(0, 0, this.LOGICAL_WIDTH, this.LOGICAL_HEIGHT);
      ctx.fillStyle = '#795548';
      ctx.fillRect(200, 300, 560, 200);
    }
  }

  static wrapTextLines(ctx, text, maxWidth) {
    const lines = [];
    let current = '';
    for (const ch of text) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  static drawPhoneChat(ctx, currentMessageIndex = 0, time = 0, messageOffset = 0) {
    const W = this.LOGICAL_WIDTH;
    const H = this.LOGICAL_HEIGHT;

    // Soft twilight ambient backdrop (uses blurred bedroom scene behind phone if loaded)
    if (this.images.bedroom) {
      ctx.save();
      this.drawImageCover(ctx, this.images.bedroom, 0, 0, W, H, 0.45);
      ctx.fillStyle = 'rgba(18, 12, 30, 0.72)';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    } else {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#1e1633');
      bg.addColorStop(0.5, '#2b1f3d');
      bg.addColorStop(1, '#1a1a2e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
    }

    // Phone bezel geometry — positioned cleanly above the floating dialogue box and speaker badge across all viewports
    const phoneX = 280;
    const phoneY = 16;
    const phoneW = 400;
    const phoneH = 406;
    const headerH = 52;

    // Soft drop shadow around phone
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = '#14111f';
    ctx.beginPath();
    ctx.roundRect(phoneX - 8, phoneY - 8, phoneW + 16, phoneH + 16, 30);
    ctx.fill();
    ctx.restore();

    // Outer metallic rim
    ctx.strokeStyle = 'rgba(255, 224, 236, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(phoneX - 8, phoneY - 8, phoneW + 16, phoneH + 16, 30);
    ctx.stroke();

    // Clip to inner screen
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(phoneX, phoneY, phoneW, phoneH, 22);
    ctx.clip();

    // Chat screen background
    const screenGrad = ctx.createLinearGradient(phoneX, phoneY, phoneX, phoneY + phoneH);
    screenGrad.addColorStop(0, '#f4eff4');
    screenGrad.addColorStop(1, '#ebe4ee');
    ctx.fillStyle = screenGrad;
    ctx.fillRect(phoneX, phoneY, phoneW, phoneH);

    // Header bar
    const headerGrad = ctx.createLinearGradient(phoneX, phoneY, phoneX + phoneW, phoneY + headerH);
    headerGrad.addColorStop(0, '#4f6294');
    headerGrad.addColorStop(1, '#6a5b94');
    ctx.fillStyle = headerGrad;
    ctx.fillRect(phoneX, phoneY, phoneW, headerH);

    // Header avatar
    if (this.images.boyFace) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(phoneX + 34, phoneY + headerH / 2, 18, 0, Math.PI * 2);
      ctx.clip();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(phoneX + 52, phoneY + headerH / 2 - 18);
      ctx.scale(-1, 1);
      ctx.drawImage(this.images.boyFace, 0, 0, 36, 36);
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(phoneX + 34, phoneY + headerH / 2, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Contact name
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 17px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('申玮玮', phoneX + 62, phoneY + headerH / 2);

    // Subtle online indicator dot
    ctx.fillStyle = '#6ee7a0';
    ctx.beginPath();
    ctx.arc(phoneX + phoneW - 24, phoneY + headerH / 2, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Compute visible messages
    const fontSpec = '14px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
    ctx.font = fontSpec;
    ctx.textBaseline = 'top';

    const maxVisible = Math.min(
      this.PHONE_MESSAGES.length,
      Math.max(0, messageOffset + currentMessageIndex + 1)
    );
    const visibleMessages = this.PHONE_MESSAGES.slice(0, maxVisible);

    const maxBubbleTextW = 224;
    const padX = 13;
    const padY = 9;
    const lineHeight = 20;
    const msgGap = 12;
    const avatarSize = 32;

    const layouts = visibleMessages.map((msg) => {
      const lines = this.wrapTextLines(ctx, msg.text, maxBubbleTextW);
      const maxLineW = lines.reduce((m, line) => Math.max(m, ctx.measureText(line).width), 0);
      const width = Math.min(maxBubbleTextW + padX * 2, Math.max(46, maxLineW + padX * 2));
      const height = lines.length * lineHeight + padY * 2;
      return { msg, lines, width, height };
    });

    const totalHeight = layouts.reduce((sum, item) => sum + item.height + msgGap, 0);
    const viewTop = phoneY + headerH + 14;
    const viewBottom = phoneY + phoneH - 14;
    const viewHeight = viewBottom - viewTop;
    let cursorY = totalHeight > viewHeight ? viewBottom - totalHeight + msgGap : viewTop;

    // Clip messages area so scrolling messages never overlap header
    ctx.save();
    ctx.beginPath();
    ctx.rect(phoneX, phoneY + headerH, phoneW, phoneH - headerH);
    ctx.clip();

    layouts.forEach((item, idx) => {
      const isMe = item.msg.speaker === '我';
      const isLatest = idx === layouts.length - 1;
      const avatarX = isMe ? phoneX + phoneW - 14 - avatarSize : phoneX + 14;
      const avatarImg = isMe ? this.images.girlFace : this.images.boyFace;

      // Mini avatar
      if (avatarImg) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(avatarX, cursorY + 2, avatarSize, avatarSize, 8);
        ctx.clip();
        ctx.imageSmoothingEnabled = false;
        if (!isMe) {
          ctx.translate(avatarX + avatarSize, cursorY + 2);
          ctx.scale(-1, 1);
          ctx.drawImage(avatarImg, 0, 0, avatarSize, avatarSize);
        } else {
          ctx.drawImage(avatarImg, avatarX, cursorY + 2, avatarSize, avatarSize);
        }
        ctx.restore();
      }

      const bubbleX = isMe
        ? avatarX - 10 - item.width
        : avatarX + avatarSize + 10;
      const bubbleY = cursorY;

      // Bubble shadow
      ctx.save();
      ctx.shadowColor = isLatest ? 'rgba(106, 91, 148, 0.22)' : 'rgba(20, 15, 35, 0.08)';
      ctx.shadowBlur = isLatest ? 12 : 6;
      ctx.shadowOffsetY = 2;

      ctx.fillStyle = isMe ? '#95ec69' : '#ffffff';
      ctx.beginPath();
      ctx.roundRect(bubbleX, bubbleY, item.width, item.height, 10);
      ctx.fill();
      ctx.restore();

      // Correct bubble tail color matching bubble fill
      ctx.fillStyle = isMe ? '#95ec69' : '#ffffff';
      ctx.beginPath();
      if (isMe) {
        ctx.moveTo(bubbleX + item.width - 1, bubbleY + 11);
        ctx.lineTo(bubbleX + item.width + 6, bubbleY + 16);
        ctx.lineTo(bubbleX + item.width - 1, bubbleY + 21);
      } else {
        ctx.moveTo(bubbleX + 1, bubbleY + 11);
        ctx.lineTo(bubbleX - 6, bubbleY + 16);
        ctx.lineTo(bubbleX + 1, bubbleY + 21);
      }
      ctx.closePath();
      ctx.fill();

      // Message text
      ctx.fillStyle = '#1f1b24';
      ctx.font = fontSpec;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      item.lines.forEach((line, lineIdx) => {
        ctx.fillText(line, bubbleX + padX, bubbleY + padY + lineIdx * lineHeight);
      });

      cursorY += item.height + msgGap;
    });

    ctx.restore();
    ctx.restore();
  }

  static drawStarJar(ctx, x, y, scale = 1) {
    if (this.images.starJar) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const w = 100 * scale;
      const h = (this.images.starJar.naturalHeight && this.images.starJar.naturalWidth)
        ? w * (this.images.starJar.naturalHeight / this.images.starJar.naturalWidth)
        : 140 * scale;
      ctx.shadowColor = 'rgba(255, 215, 130, 0.35)';
      ctx.shadowBlur = 18;
      ctx.drawImage(this.images.starJar, x - w / 2, y - h / 2, w, h);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.ellipse(x, y - 30 * scale, 25 * scale, 35 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  static drawStar(ctx, x, y, size) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const px = x + Math.cos(angle) * size;
      const py = y + Math.sin(angle) * size;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  static drawDrone(ctx, x, y) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (this.images.drone) {
      const w = 88;
      const h = (this.images.drone.naturalHeight && this.images.drone.naturalWidth)
        ? w * (this.images.drone.naturalHeight / this.images.drone.naturalWidth)
        : 66;
      ctx.shadowColor = 'rgba(255, 240, 210, 0.35)';
      ctx.shadowBlur = 16;
      ctx.drawImage(this.images.drone, x - w / 2, y - h / 2, w, h);
    } else {
      ctx.fillStyle = '#333';
      ctx.fillRect(x - 30, y, 60, 20);
    }

    if (this.images.starJar) {
      const sw = 48;
      const sh = (this.images.starJar.naturalHeight && this.images.starJar.naturalWidth)
        ? sw * (this.images.starJar.naturalHeight / this.images.starJar.naturalWidth)
        : 68;
      ctx.shadowColor = 'rgba(255, 210, 140, 0.5)';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = 'rgba(255, 240, 210, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y + 18);
      ctx.lineTo(x, y + 54);
      ctx.stroke();
      ctx.drawImage(this.images.starJar, x - sw / 2, y + 52, sw, sh);
    }
    ctx.restore();
  }
}

PixelArt.loadImages();
