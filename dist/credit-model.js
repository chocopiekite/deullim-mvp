'use strict';

globalThis.DeullimCredits = (() => {
  const rates = Object.freeze({check: 1, dialogue: 2, sound: 4});
  const plan = Object.freeze({
    freeVideoSeconds: 60,
    monthlyChecks: 5,
    packCredits: 60,
    packPriceWon: 2900,
    packValidityYears: 1,
  });
  const storageKey = 'deullim-credit-preview-v1';

  function quote(kind, seconds, free = false) {
    if (!Object.hasOwn(rates, kind) || !Number.isFinite(seconds) || seconds <= 0 || seconds > 1800.1) {
      throw Error('영상 길이를 확인해 주세요.');
    }
    const units = Math.ceil(seconds / 30);
    return {kind, seconds, units, rate: rates[kind], credits: free ? 0 : units * rates[kind], free};
  }

  function monthKey(date) {
    return date.getFullYear() * 12 + date.getMonth();
  }

  class Wallet {
    constructor(storage, now = () => new Date()) {
      this.storage = storage;
      this.now = now;
      this.state = {balance: 100, firstVideo: null, month: null, monthlyUsed: 0, entries: []};
      try {
        const saved = JSON.parse(storage.getItem(storageKey));
        if (saved && Number.isSafeInteger(saved.balance) && saved.balance >= 0 && Array.isArray(saved.entries)) {
          this.state.balance = saved.balance;
          this.state.entries = saved.entries.slice(-100);
          if (typeof saved.firstVideo === 'string') this.state.firstVideo = saved.firstVideo;
          if (Number.isInteger(saved.month) && Number.isInteger(saved.monthlyUsed) &&
              saved.monthlyUsed >= 0 && saved.monthlyUsed <= plan.monthlyChecks) {
            this.state.month = saved.month;
            this.state.monthlyUsed = saved.monthlyUsed;
          }
        }
      } catch {}
    }

    get monthlyRemaining() {
      const used = this.state.month === monthKey(this.now()) ? this.state.monthlyUsed : 0;
      return plan.monthlyChecks - used;
    }

    checkQuote(seconds, videoKey) {
      const paid = quote('check', seconds);
      if (!videoKey || seconds > plan.freeVideoSeconds) return paid;
      if (this.state.firstVideo === null || this.state.firstVideo === videoKey) {
        return {...paid, credits: 0, free: true, allowance: 'firstVideo', videoKey};
      }
      if (this.monthlyRemaining > 0) {
        return {...paid, credits: 0, free: true, allowance: 'monthly', month: monthKey(this.now())};
      }
      return paid;
    }

    hasFreeDialogue(videoKey) {
      return Boolean(videoKey && this.state.firstVideo === videoKey);
    }

    save() {
      try {
        this.storage.setItem(storageKey, JSON.stringify(this.state));
      } catch {}
    }

    settle(id, q) {
      if (this.state.entries.some(entry => entry.id === id)) return false;
      if (q.credits > this.state.balance) throw Error('체험 크레딧이 부족해요.');
      this.state.balance -= q.credits;
      if (q.allowance === 'firstVideo') this.state.firstVideo ??= q.videoKey;
      if (q.allowance === 'monthly' && q.month === monthKey(this.now())) {
        this.state.monthlyUsed = Math.min(plan.monthlyChecks, plan.monthlyChecks - this.monthlyRemaining + 1);
        this.state.month = q.month;
      }
      this.state.entries.push({id, kind: q.kind, seconds: q.seconds, credits: q.credits, at: this.now().getTime()});
      this.state.entries = this.state.entries.slice(-100);
      this.save();
      return true;
    }

    topUp() {
      this.state.balance += 100;
      this.save();
    }
  }

  return {quote, Wallet, rates, plan};
})();
