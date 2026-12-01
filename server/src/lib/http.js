export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Small request-body validators. They throw HttpError(400) with a readable message. */
export const v = {
  str(value, name, { max = 5000, required = true, min = 0 } = {}) {
    if (value == null || value === '') {
      if (required) throw new HttpError(400, `${name} is required.`);
      return '';
    }
    if (typeof value !== 'string') throw new HttpError(400, `${name} must be text.`);
    const s = value.trim();
    if (s.length < min) throw new HttpError(400, `${name} must be at least ${min} characters.`);
    if (s.length > max) throw new HttpError(400, `${name} is too long (max ${max} characters).`);
    return s;
  },
  email(value) {
    const s = v.str(value, 'Email', { max: 254 }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new HttpError(400, 'Please enter a valid email address.');
    return s;
  },
  strList(value, name, { maxItems = 50, maxLen = 80 } = {}) {
    if (value == null) return [];
    if (!Array.isArray(value)) throw new HttpError(400, `${name} must be a list.`);
    return [...new Set(value.filter((x) => typeof x === 'string').map((x) => x.trim()).filter(Boolean))]
      .slice(0, maxItems).map((x) => x.slice(0, maxLen));
  },
  obj(value, name) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, `${name} is required.`);
    return value;
  },
};

