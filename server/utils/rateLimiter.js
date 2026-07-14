class RateLimiter {
  constructor({ maxRequests, windowMs, name = 'default' }) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.name = name;
    this.tokens = maxRequests;
    this.lastRefill = Date.now();
    this.queue = [];
  }

  _refill() {
    const now = Date.now();
    const elapsed = now - this.lastRefill;
    const tokensToAdd = (elapsed / this.windowMs) * this.maxRequests;
    this.tokens = Math.min(this.maxRequests, this.tokens + tokensToAdd);
    this.lastRefill = now;
  }

  async acquire() {
    this._refill();
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    // Wait for next available slot
    const waitTime = ((1 - this.tokens) / this.maxRequests) * this.windowMs;
    return new Promise((resolve) => {
      setTimeout(() => {
        this._refill();
        this.tokens -= 1;
        resolve(true);
      }, Math.ceil(waitTime));
    });
  }

  getStatus() {
    this._refill();
    return {
      name: this.name,
      remaining: Math.floor(this.tokens),
      max: this.maxRequests,
      windowMs: this.windowMs,
    };
  }
}

module.exports = RateLimiter;
