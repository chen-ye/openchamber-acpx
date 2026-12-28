import { createRequire } from "node:module";
var __create = Object.create;
var __getProtoOf = Object.getPrototypeOf;
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
function __accessProp(key) {
  return this[key];
}
var __toESMCache_node;
var __toESMCache_esm;
var __toESM = (mod, isNodeMode, target) => {
  var canCache = mod != null && typeof mod === "object";
  if (canCache) {
    var cache = isNodeMode ? __toESMCache_node ??= new WeakMap : __toESMCache_esm ??= new WeakMap;
    var cached = cache.get(mod);
    if (cached)
      return cached;
  }
  target = mod != null ? __create(__getProtoOf(mod)) : {};
  const to = isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", { value: mod, enumerable: true }) : target;
  if (mod && typeof mod === "object" || typeof mod === "function") {
    for (let key of __getOwnPropNames(mod))
      if (!__hasOwnProp.call(to, key))
        __defProp(to, key, {
          get: __accessProp.bind(mod, key),
          enumerable: true
        });
  }
  if (canCache)
    cache.set(mod, to);
  return to;
};
var __commonJS = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);
var __require = /* @__PURE__ */ createRequire(import.meta.url);

// node_modules/ws/lib/constants.js
var require_constants = __commonJS(function(exports, module) {
  var BINARY_TYPES = ["nodebuffer", "arraybuffer", "fragments"];
  var hasBlob = typeof Blob !== "undefined";
  if (hasBlob)
    BINARY_TYPES.push("blob");
  module.exports = {
    BINARY_TYPES,
    CLOSE_TIMEOUT: 30000,
    EMPTY_BUFFER: Buffer.alloc(0),
    GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
    hasBlob,
    kForOnEventAttribute: /* @__PURE__ */ Symbol("kIsForOnEventAttribute"),
    kListener: /* @__PURE__ */ Symbol("kListener"),
    kStatusCode: /* @__PURE__ */ Symbol("status-code"),
    kWebSocket: /* @__PURE__ */ Symbol("websocket"),
    NOOP: () => {}
  };
});

// node_modules/ws/lib/buffer-util.js
var require_buffer_util = __commonJS(function(exports, module) {
  var { websocketMask, websocketUnmask } = __require("http");
  var {
    types: { isAnyArrayBuffer }
  } = __require("util");
  var { EMPTY_BUFFER } = require_constants();
  var FastBuffer = Buffer[Symbol.species];
  function concat(list, totalLength) {
    if (list.length === 0)
      return EMPTY_BUFFER;
    if (list.length === 1)
      return list[0];
    const target = Buffer.allocUnsafe(totalLength);
    let offset = 0;
    for (let i = 0;i < list.length; i++) {
      const buf = list[i];
      target.set(buf, offset);
      offset += buf.length;
    }
    if (offset < totalLength) {
      return new FastBuffer(target.buffer, target.byteOffset, offset);
    }
    return target;
  }
  function concatSlow(list, totalLength) {
    if (list.length === 0)
      return EMPTY_BUFFER;
    if (list.length === 1) {
      const buf = list[0];
      if (buf.length === buf.buffer.byteLength)
        return buf;
      const target = Buffer.allocUnsafeSlow(buf.length);
      target.set(buf);
      return target;
    }
    const target = Buffer.allocUnsafeSlow(totalLength);
    let offset = 0;
    for (let i = 0;i < list.length; i++) {
      const buf = list[i];
      target.set(buf, offset);
      offset += buf.length;
    }
    if (offset < totalLength) {
      return new FastBuffer(target.buffer, target.byteOffset, offset);
    }
    return target;
  }
  function _mask(source, mask, output, offset, length) {
    for (let i = 0;i < length; i++) {
      output[offset + i] = source[i] ^ mask[i & 3];
    }
  }
  function _unmask(buffer, mask) {
    for (let i = 0;i < buffer.length; i++) {
      buffer[i] ^= mask[i & 3];
    }
  }
  function toArrayBuffer(buf) {
    if (buf.length === buf.buffer.byteLength) {
      return buf.buffer;
    }
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
  }
  function toBuffer(data) {
    toBuffer.readOnly = true;
    if (Buffer.isBuffer(data))
      return data;
    let buf;
    if (isAnyArrayBuffer(data)) {
      buf = new FastBuffer(data);
    } else if (ArrayBuffer.isView(data)) {
      buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
    } else {
      buf = Buffer.from(data);
      toBuffer.readOnly = false;
    }
    return buf;
  }
  module.exports = {
    concat,
    concatSlow,
    mask: _mask,
    toArrayBuffer,
    toBuffer,
    unmask: _unmask
  };
  if (websocketMask) {
    module.exports.mask = function(source, mask, output, offset, length) {
      if (length < 24)
        _mask(source, mask, output, offset, length);
      else
        websocketMask(source, mask, output, offset, length);
    };
    module.exports.unmask = function(buffer, mask) {
      if (buffer.length < 24)
        _unmask(buffer, mask);
      else
        websocketUnmask(buffer, mask);
    };
  } else if (!process.env.WS_NO_BUFFER_UTIL) {
    try {
      const bufferUtil = (()=>{throw new Error("Cannot require module "+"bufferutil");})();
      module.exports.mask = function(source, mask2, output, offset, length) {
        if (length < 48)
          _mask(source, mask2, output, offset, length);
        else
          bufferUtil.mask(source, mask2, output, offset, length);
      };
      module.exports.unmask = function(buffer, mask) {
        if (buffer.length < 32)
          _unmask(buffer, mask);
        else
          bufferUtil.unmask(buffer, mask);
      };
    } catch (e) {}
  }
});

// node_modules/ws/lib/limiter.js
var require_limiter = __commonJS(function(exports, module) {
  var kDone = /* @__PURE__ */ Symbol("kDone");
  var kRun = /* @__PURE__ */ Symbol("kRun");

  class Limiter {
    constructor(concurrency) {
      this[kDone] = () => {
        this.pending--;
        this[kRun]();
      };
      this.concurrency = concurrency || Infinity;
      this.jobs = [];
      this.pending = 0;
    }
    add(job) {
      this.jobs.push(job);
      this[kRun]();
    }
    [kRun]() {
      if (this.pending === this.concurrency)
        return;
      if (this.jobs.length) {
        const job = this.jobs.shift();
        this.pending++;
        job(this[kDone]);
      }
    }
  }
  module.exports = Limiter;
});

// node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = __commonJS(function(exports, module) {
  var zlib = __require("zlib");
  var bufferUtil = require_buffer_util();
  var Limiter = require_limiter();
  var { kStatusCode, NOOP } = require_constants();
  var FastBuffer = Buffer[Symbol.species];
  var TRAILER = Buffer.from([0, 0, 255, 255]);
  var kPerMessageDeflate = /* @__PURE__ */ Symbol("permessage-deflate");
  var kTotalLength = /* @__PURE__ */ Symbol("total-length");
  var kCallback = /* @__PURE__ */ Symbol("callback");
  var kBuffers = /* @__PURE__ */ Symbol("buffers");
  var windowBitsRegex = /^(?:[89]|1[0-5])$/;
  var zlibLimiter;

  class PerMessageDeflate {
    constructor(options) {
      this._options = options || {};
      this._threshold = this._options.threshold !== undefined ? this._options.threshold : 1024;
      this._maxPayload = this._options.maxPayload | 0;
      this._isServer = !!this._options.isServer;
      this._deflate = null;
      this._inflate = null;
      this.params = null;
      if (!zlibLimiter) {
        const concurrency = this._options.concurrencyLimit !== undefined ? this._options.concurrencyLimit : 10;
        zlibLimiter = new Limiter(concurrency);
      }
    }
    static get extensionName() {
      return "permessage-deflate";
    }
    offer() {
      const params = {};
      if (this._options.serverNoContextTakeover) {
        params.server_no_context_takeover = true;
      }
      if (this._options.clientNoContextTakeover) {
        params.client_no_context_takeover = true;
      }
      if (this._options.serverMaxWindowBits) {
        params.server_max_window_bits = this._options.serverMaxWindowBits;
      }
      if (this._options.clientMaxWindowBits) {
        params.client_max_window_bits = this._options.clientMaxWindowBits;
      } else if (this._options.clientMaxWindowBits == null) {
        params.client_max_window_bits = true;
      }
      return params;
    }
    accept(configurations) {
      configurations = this.normalizeParams(configurations);
      this.params = this._isServer ? this.acceptAsServer(configurations) : this.acceptAsClient(configurations);
      return this.params;
    }
    cleanup() {
      if (this._inflate) {
        this._inflate.close();
        this._inflate = null;
      }
      if (this._deflate) {
        const callback = this._deflate[kCallback];
        this._deflate.close();
        this._deflate = null;
        if (callback) {
          callback(new Error("The deflate stream was closed while data was being processed"));
        }
      }
    }
    acceptAsServer(offers) {
      const opts = this._options;
      const accepted = offers.find((params) => {
        if (opts.serverNoContextTakeover === false && params.server_no_context_takeover || params.server_max_window_bits && (opts.serverMaxWindowBits === false || typeof opts.serverMaxWindowBits === "number" && opts.serverMaxWindowBits > params.server_max_window_bits) || typeof opts.clientMaxWindowBits === "number" && (typeof params.client_max_window_bits === "number" ? opts.clientMaxWindowBits > params.client_max_window_bits : !params.client_max_window_bits)) {
          return false;
        }
        return true;
      });
      if (!accepted) {
        throw new Error("None of the extension offers can be accepted");
      }
      if (opts.serverNoContextTakeover) {
        accepted.server_no_context_takeover = true;
      }
      if (opts.clientNoContextTakeover) {
        accepted.client_no_context_takeover = true;
      }
      if (typeof opts.serverMaxWindowBits === "number") {
        accepted.server_max_window_bits = opts.serverMaxWindowBits;
      }
      if (typeof opts.clientMaxWindowBits === "number") {
        accepted.client_max_window_bits = opts.clientMaxWindowBits;
      } else if (accepted.client_max_window_bits === true || opts.clientMaxWindowBits === false) {
        delete accepted.client_max_window_bits;
      }
      return accepted;
    }
    acceptAsClient(response) {
      if (response.length > 1) {
        throw new Error("Multiple extension negotiation responses");
      }
      const params = response[0];
      if (!params.client_no_context_takeover) {
        if (this._options.clientNoContextTakeover) {
          params.client_no_context_takeover = true;
        }
      } else if (this._options.clientNoContextTakeover === false) {
        throw new Error('Unexpected parameter "client_no_context_takeover"');
      }
      if (this._options.serverNoContextTakeover && !params.server_no_context_takeover) {
        throw new Error('Missing parameter "server_no_context_takeover"');
      }
      if (!params.client_max_window_bits) {
        if (typeof this._options.clientMaxWindowBits === "number") {
          params.client_max_window_bits = this._options.clientMaxWindowBits;
        }
      } else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) {
        throw new Error('Unexpected or invalid parameter "client_max_window_bits"');
      }
      if (typeof this._options.serverMaxWindowBits === "number" && (!params.server_max_window_bits || params.server_max_window_bits > this._options.serverMaxWindowBits)) {
        throw new Error('Missing or invalid parameter "server_max_window_bits"');
      }
      return params;
    }
    normalizeParams(configurations) {
      configurations.forEach((params) => {
        Object.keys(params).forEach((key) => {
          let value = params[key];
          if (value.length > 1) {
            throw new Error(`Parameter "${key}" must have only a single value`);
          }
          value = value[0];
          if (key === "client_max_window_bits") {
            if (value !== true) {
              if (!windowBitsRegex.test(value)) {
                throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
              }
              value = +value;
            } else if (!this._isServer) {
              throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
            }
          } else if (key === "server_max_window_bits") {
            if (!windowBitsRegex.test(value)) {
              throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
            }
            value = +value;
          } else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
            if (value !== true) {
              throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
            }
          } else {
            throw new Error(`Unknown parameter "${key}"`);
          }
          params[key] = value;
        });
      });
      return configurations;
    }
    decompress(data, fin, callback) {
      zlibLimiter.add((done) => {
        this._decompress(data, fin, (err, result) => {
          done();
          callback(err, result);
        });
      });
    }
    compress(data, fin, callback) {
      zlibLimiter.add((done) => {
        this._compress(data, fin, (err, result) => {
          done();
          callback(err, result);
        });
      });
    }
    _decompress(data, fin, callback) {
      const endpoint = this._isServer ? "client" : "server";
      if (!this._inflate) {
        const key = `${endpoint}_max_window_bits`;
        const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
        this._inflate = zlib.createInflateRaw({
          ...this._options.zlibInflateOptions,
          windowBits
        });
        this._inflate[kPerMessageDeflate] = this;
        this._inflate[kTotalLength] = 0;
        this._inflate[kBuffers] = [];
        this._inflate.on("error", inflateOnError);
        this._inflate.on("data", inflateOnData);
      }
      this._inflate[kCallback] = callback;
      this._inflate.write(data);
      if (fin)
        this._inflate.write(TRAILER);
      this._inflate.flush(() => {
        if (!this._inflate) {
          return;
        }
        const concat2 = fin ? bufferUtil.concat : bufferUtil.concatSlow;
        const data = concat2(this._inflate[kBuffers], this._inflate[kTotalLength]);
        if (this._inflate._readableState.endEmitted) {
          this._inflate.close();
          this._inflate = null;
        } else {
          this._inflate[kTotalLength] = 0;
          this._inflate[kBuffers] = [];
          if (fin && this.params[`${endpoint}_no_context_takeover`]) {
            this._inflate.reset();
          }
        }
        callback(null, data);
      });
    }
    _compress(data, fin, callback) {
      const endpoint = this._isServer ? "server" : "client";
      if (!this._deflate) {
        const key = `${endpoint}_max_window_bits`;
        const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
        this._deflate = zlib.createDeflateRaw({
          ...this._options.zlibDeflateOptions,
          windowBits
        });
        this._deflate[kTotalLength] = 0;
        this._deflate[kBuffers] = [];
        this._deflate.on("data", deflateOnData);
      }
      this._deflate[kCallback] = callback;
      this._deflate.write(data);
      this._deflate.flush(zlib.Z_SYNC_FLUSH, () => {
        if (!this._deflate) {
          return;
        }
        let data = bufferUtil.concat(this._deflate[kBuffers], this._deflate[kTotalLength]);
        if (fin) {
          data = new FastBuffer(data.buffer, data.byteOffset, data.length - 4);
        }
        this._deflate[kCallback] = null;
        this._deflate[kTotalLength] = 0;
        this._deflate[kBuffers] = [];
        if (fin && this.params[`${endpoint}_no_context_takeover`]) {
          this._deflate.reset();
        }
        callback(null, data);
      });
    }
  }
  module.exports = PerMessageDeflate;
  function deflateOnData(chunk) {
    this[kBuffers].push(chunk);
    this[kTotalLength] += chunk.length;
  }
  function inflateOnData(chunk) {
    this[kTotalLength] += chunk.length;
    if (this[kPerMessageDeflate]._maxPayload < 1 || this[kTotalLength] <= this[kPerMessageDeflate]._maxPayload) {
      this[kBuffers].push(chunk);
      return;
    }
    this.removeListener("data", inflateOnData);
    this.removeListener("error", inflateOnError);
    this.on("error", NOOP);
    this.close();
    this[kPerMessageDeflate]._inflate = null;
    const err = new RangeError("Max payload size exceeded");
    err.code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
    err[kStatusCode] = 1009;
    this[kCallback](err);
  }
  function inflateOnError(err) {
    this[kPerMessageDeflate]._inflate = null;
    err[kStatusCode] = 1007;
    this[kCallback](err);
  }
});

// node_modules/ws/lib/validation.js
var require_validation = __commonJS(function(exports, module) {
  var { isUtf8 } = __require("buffer");
  var { hasBlob } = require_constants();
  var tokenChars = [
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    0,
    1,
    1,
    1,
    1,
    1,
    0,
    0,
    1,
    1,
    0,
    1,
    1,
    0,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    0,
    0,
    0,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    0,
    1,
    0,
    1,
    0
  ];
  function isValidStatusCode(code) {
    return code >= 1000 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3000 && code <= 4999;
  }
  function _isValidUTF8(buf) {
    const len = buf.length;
    let i = 0;
    while (i < len) {
      if ((buf[i] & 128) === 0) {
        i++;
      } else if ((buf[i] & 224) === 192) {
        if (i + 1 === len || (buf[i + 1] & 192) !== 128 || (buf[i] & 254) === 192) {
          return false;
        }
        i += 2;
      } else if ((buf[i] & 240) === 224) {
        if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || buf[i] === 237 && (buf[i + 1] & 224) === 160) {
          return false;
        }
        i += 3;
      } else if ((buf[i] & 248) === 240) {
        if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) {
          return false;
        }
        i += 4;
      } else {
        return false;
      }
    }
    return true;
  }
  function isBlob(value) {
    return hasBlob && typeof value === "object" && typeof value.arrayBuffer === "function" && typeof value.type === "string" && typeof value.stream === "function" && (value[Symbol.toStringTag] === "Blob" || value[Symbol.toStringTag] === "File");
  }
  module.exports = {
    isBlob,
    isValidStatusCode,
    isValidUTF8: _isValidUTF8,
    tokenChars
  };
  if (isUtf8) {
    module.exports.isValidUTF8 = function(buf) {
      return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
    };
  } else if (!process.env.WS_NO_UTF_8_VALIDATE) {
    try {
      const isValidUTF8 = (()=>{throw new Error("Cannot require module "+"utf-8-validate");})();
      module.exports.isValidUTF8 = function(buf) {
        return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
      };
    } catch (e) {}
  }
});

// node_modules/ws/lib/receiver.js
var require_receiver = __commonJS(function(exports, module) {
  var { Writable } = __require("stream");
  var PerMessageDeflate = require_permessage_deflate();
  var {
    BINARY_TYPES,
    EMPTY_BUFFER,
    kStatusCode,
    kWebSocket
  } = require_constants();
  var { concat, toArrayBuffer, unmask } = require_buffer_util();
  var { isValidStatusCode, isValidUTF8 } = require_validation();
  var FastBuffer = Buffer[Symbol.species];
  var GET_INFO = 0;
  var GET_PAYLOAD_LENGTH_16 = 1;
  var GET_PAYLOAD_LENGTH_64 = 2;
  var GET_MASK = 3;
  var GET_DATA = 4;
  var INFLATING = 5;
  var DEFER_EVENT = 6;

  class Receiver extends Writable {
    constructor(options = {}) {
      super();
      this._allowSynchronousEvents = options.allowSynchronousEvents !== undefined ? options.allowSynchronousEvents : true;
      this._binaryType = options.binaryType || BINARY_TYPES[0];
      this._extensions = options.extensions || {};
      this._isServer = !!options.isServer;
      this._maxBufferedChunks = options.maxBufferedChunks | 0;
      this._maxFragments = options.maxFragments | 0;
      this._maxPayload = options.maxPayload | 0;
      this._skipUTF8Validation = !!options.skipUTF8Validation;
      this[kWebSocket] = undefined;
      this._bufferedBytes = 0;
      this._buffers = [];
      this._headIndex = 0;
      this._compressed = false;
      this._payloadLength = 0;
      this._mask = undefined;
      this._fragmented = 0;
      this._masked = false;
      this._fin = false;
      this._opcode = 0;
      this._totalPayloadLength = 0;
      this._messageLength = 0;
      this._numFragments = 0;
      this._fragments = [];
      this._errored = false;
      this._loop = false;
      this._state = GET_INFO;
    }
    _write(chunk, encoding, cb) {
      if (this._errored || this._opcode === 8 && this._state === GET_INFO) {
        cb();
        return;
      }
      if (this._maxBufferedChunks > 0 && this._buffers.length >= this._maxBufferedChunks) {
        cb(this.createError(RangeError, "Too many buffered chunks", false, 1008, "WS_ERR_TOO_MANY_BUFFERED_PARTS"));
        return;
      }
      this._bufferedBytes += chunk.length;
      this._buffers.push(chunk);
      this.startLoop(cb);
    }
    consume(n) {
      this._bufferedBytes -= n;
      const head = this._buffers[this._headIndex];
      if (n === head.length) {
        this._headIndex++;
        if (!this._fin && !this._compressed && this._state === GET_DATA && head.length !== head.buffer.byteLength) {
          const dst = Buffer.allocUnsafeSlow(n);
          dst.set(head);
          return dst;
        }
        return head;
      }
      if (n < head.length) {
        this._buffers[this._headIndex] = new FastBuffer(head.buffer, head.byteOffset + n, head.length - n);
        if (!this._fin && !this._compressed && this._state === GET_DATA) {
          const dst = Buffer.allocUnsafeSlow(n);
          dst.set(new Uint8Array(head.buffer, head.byteOffset, n));
          return dst;
        }
        return new FastBuffer(head.buffer, head.byteOffset, n);
      }
      let dst;
      if (!this._fin && !this._compressed && this._state === GET_DATA) {
        dst = Buffer.allocUnsafeSlow(n);
      } else {
        dst = Buffer.allocUnsafe(n);
      }
      do {
        const buf = this._buffers[this._headIndex];
        const offset = dst.length - n;
        if (n >= buf.length) {
          dst.set(buf, offset);
          this._headIndex++;
        } else {
          dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset);
          this._buffers[this._headIndex] = new FastBuffer(buf.buffer, buf.byteOffset + n, buf.length - n);
        }
        n -= buf.length;
      } while (n > 0);
      return dst;
    }
    flushConsumedBuffers() {
      if (this._headIndex === 0)
        return;
      this._buffers.splice(0, this._headIndex);
      this._headIndex = 0;
    }
    startLoop(cb) {
      this._loop = true;
      do {
        switch (this._state) {
          case GET_INFO:
            this.getInfo(cb);
            break;
          case GET_PAYLOAD_LENGTH_16:
            this.getPayloadLength16(cb);
            break;
          case GET_PAYLOAD_LENGTH_64:
            this.getPayloadLength64(cb);
            break;
          case GET_MASK:
            this.getMask();
            break;
          case GET_DATA:
            this.getData(cb);
            break;
          case INFLATING:
          case DEFER_EVENT:
            this.flushConsumedBuffers();
            this._loop = false;
            return;
        }
      } while (this._loop);
      this.flushConsumedBuffers();
      if (!this._errored)
        cb();
    }
    getInfo(cb) {
      if (this._bufferedBytes < 2) {
        this._loop = false;
        return;
      }
      let buf = this._buffers[this._headIndex];
      if (buf.length > 2) {
        this._bufferedBytes -= 2;
        this._buffers[this._headIndex] = new FastBuffer(buf.buffer, buf.byteOffset + 2, buf.length - 2);
      } else {
        buf = this.consume(2);
      }
      if ((buf[0] & 48) !== 0) {
        const error = this.createError(RangeError, "RSV2 and RSV3 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_2_3");
        cb(error);
        return;
      }
      const compressed = (buf[0] & 64) === 64;
      if (compressed && !this._extensions[PerMessageDeflate.extensionName]) {
        const error = this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1");
        cb(error);
        return;
      }
      this._fin = (buf[0] & 128) === 128;
      this._opcode = buf[0] & 15;
      this._payloadLength = buf[1] & 127;
      if (this._opcode === 0) {
        if (compressed) {
          const error = this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1");
          cb(error);
          return;
        }
        if (!this._fragmented) {
          const error = this.createError(RangeError, "invalid opcode 0", true, 1002, "WS_ERR_INVALID_OPCODE");
          cb(error);
          return;
        }
        this._opcode = this._fragmented;
      } else if (this._opcode === 1 || this._opcode === 2) {
        if (this._fragmented) {
          const error = this.createError(RangeError, `invalid opcode ${this._opcode}`, true, 1002, "WS_ERR_INVALID_OPCODE");
          cb(error);
          return;
        }
        this._compressed = compressed;
      } else if (this._opcode > 7 && this._opcode < 11) {
        if (!this._fin) {
          const error = this.createError(RangeError, "FIN must be set", true, 1002, "WS_ERR_EXPECTED_FIN");
          cb(error);
          return;
        }
        if (compressed) {
          const error = this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1");
          cb(error);
          return;
        }
        if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
          const error = this.createError(RangeError, `invalid payload length ${this._payloadLength}`, true, 1002, "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH");
          cb(error);
          return;
        }
      } else {
        const error = this.createError(RangeError, `invalid opcode ${this._opcode}`, true, 1002, "WS_ERR_INVALID_OPCODE");
        cb(error);
        return;
      }
      if (!this._fin && !this._fragmented)
        this._fragmented = this._opcode;
      this._masked = (buf[1] & 128) === 128;
      if (this._isServer) {
        if (!this._masked) {
          const error = this.createError(RangeError, "MASK must be set", true, 1002, "WS_ERR_EXPECTED_MASK");
          cb(error);
          return;
        }
      } else if (this._masked) {
        const error = this.createError(RangeError, "MASK must be clear", true, 1002, "WS_ERR_UNEXPECTED_MASK");
        cb(error);
        return;
      }
      if (this._payloadLength === 126)
        this._state = GET_PAYLOAD_LENGTH_16;
      else if (this._payloadLength === 127)
        this._state = GET_PAYLOAD_LENGTH_64;
      else
        this.haveLength(cb);
    }
    getPayloadLength16(cb) {
      if (this._bufferedBytes < 2) {
        this._loop = false;
        return;
      }
      this._payloadLength = this.consume(2).readUInt16BE(0);
      this.haveLength(cb);
    }
    getPayloadLength64(cb) {
      if (this._bufferedBytes < 8) {
        this._loop = false;
        return;
      }
      const buf = this.consume(8);
      const num = buf.readUInt32BE(0);
      if (num > Math.pow(2, 53 - 32) - 1) {
        const error = this.createError(RangeError, "Unsupported WebSocket frame: payload length > 2^53 - 1", false, 1009, "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH");
        cb(error);
        return;
      }
      this._payloadLength = num * Math.pow(2, 32) + buf.readUInt32BE(4);
      this.haveLength(cb);
    }
    haveLength(cb) {
      if (this._payloadLength && this._opcode < 8) {
        this._totalPayloadLength += this._payloadLength;
        if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
          const error = this.createError(RangeError, "Max payload size exceeded", false, 1009, "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH");
          cb(error);
          return;
        }
      }
      if (this._masked)
        this._state = GET_MASK;
      else
        this._state = GET_DATA;
    }
    getMask() {
      if (this._bufferedBytes < 4) {
        this._loop = false;
        return;
      }
      this._mask = this.consume(4);
      this._state = GET_DATA;
    }
    getData(cb) {
      let data = EMPTY_BUFFER;
      if (this._payloadLength) {
        if (this._bufferedBytes < this._payloadLength) {
          this._loop = false;
          return;
        }
        data = this.consume(this._payloadLength);
        if (this._masked && (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0) {
          unmask(data, this._mask);
        }
      }
      this._mask = undefined;
      if (this._opcode > 7) {
        this.controlMessage(data, cb);
        return;
      }
      if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
        const error = this.createError(RangeError, "Too many message fragments", false, 1008, "WS_ERR_TOO_MANY_BUFFERED_PARTS");
        cb(error);
        return;
      }
      if (this._compressed) {
        this._state = INFLATING;
        this.decompress(data, cb);
        return;
      }
      if (data.length) {
        this._messageLength = this._totalPayloadLength;
        this._fragments.push(data);
      }
      this.dataMessage(cb);
    }
    decompress(data, cb) {
      const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
      perMessageDeflate.decompress(data, this._fin, (err, buf) => {
        if (err)
          return cb(err);
        if (buf.length) {
          this._messageLength += buf.length;
          if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
            const error = this.createError(RangeError, "Max payload size exceeded", false, 1009, "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH");
            cb(error);
            return;
          }
          this._fragments.push(buf);
        }
        this.dataMessage(cb);
        if (this._state === GET_INFO)
          this.startLoop(cb);
      });
    }
    dataMessage(cb) {
      if (!this._fin) {
        this._state = GET_INFO;
        return;
      }
      const messageLength = this._messageLength;
      const fragments = this._fragments;
      this._totalPayloadLength = 0;
      this._messageLength = 0;
      this._fragmented = 0;
      this._numFragments = 0;
      this._fragments = [];
      if (this._opcode === 2) {
        let data;
        if (this._binaryType === "nodebuffer") {
          data = concat(fragments, messageLength);
        } else if (this._binaryType === "arraybuffer") {
          data = toArrayBuffer(concat(fragments, messageLength));
        } else if (this._binaryType === "blob") {
          data = new Blob(fragments);
        } else {
          data = fragments;
        }
        if (this._allowSynchronousEvents) {
          this.emit("message", data, true);
          this._state = GET_INFO;
        } else {
          this._state = DEFER_EVENT;
          setImmediate(() => {
            this.emit("message", data, true);
            this._state = GET_INFO;
            this.startLoop(cb);
          });
        }
      } else {
        const buf = concat(fragments, messageLength);
        if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
          const error = this.createError(Error, "invalid UTF-8 sequence", true, 1007, "WS_ERR_INVALID_UTF8");
          cb(error);
          return;
        }
        if (this._state === INFLATING || this._allowSynchronousEvents) {
          this.emit("message", buf, false);
          this._state = GET_INFO;
        } else {
          this._state = DEFER_EVENT;
          setImmediate(() => {
            this.emit("message", buf, false);
            this._state = GET_INFO;
            this.startLoop(cb);
          });
        }
      }
    }
    controlMessage(data, cb) {
      if (this._opcode === 8) {
        if (data.length === 0) {
          this._loop = false;
          this.emit("conclude", 1005, EMPTY_BUFFER);
          this.end();
        } else {
          const code = data.readUInt16BE(0);
          if (!isValidStatusCode(code)) {
            const error = this.createError(RangeError, `invalid status code ${code}`, true, 1002, "WS_ERR_INVALID_CLOSE_CODE");
            cb(error);
            return;
          }
          const buf = new FastBuffer(data.buffer, data.byteOffset + 2, data.length - 2);
          if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
            const error = this.createError(Error, "invalid UTF-8 sequence", true, 1007, "WS_ERR_INVALID_UTF8");
            cb(error);
            return;
          }
          this._loop = false;
          this.emit("conclude", code, buf);
          this.end();
        }
        this._state = GET_INFO;
        return;
      }
      if (this._allowSynchronousEvents) {
        this.emit(this._opcode === 9 ? "ping" : "pong", data);
        this._state = GET_INFO;
      } else {
        this._state = DEFER_EVENT;
        setImmediate(() => {
          this.emit(this._opcode === 9 ? "ping" : "pong", data);
          this._state = GET_INFO;
          this.startLoop(cb);
        });
      }
    }
    createError(ErrorCtor, message, prefix, statusCode, errorCode) {
      this._loop = false;
      this._errored = true;
      const err = new ErrorCtor(prefix ? `Invalid WebSocket frame: ${message}` : message);
      Error.captureStackTrace(err, this.createError);
      err.code = errorCode;
      err[kStatusCode] = statusCode;
      return err;
    }
  }
  module.exports = Receiver;
});

// node_modules/ws/lib/sender.js
var require_sender = __commonJS(function(exports, module) {
  var { Duplex } = __require("stream");
  var { randomFillSync } = __require("crypto");
  var {
    types: { isUint8Array }
  } = __require("util");
  var PerMessageDeflate = require_permessage_deflate();
  var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
  var { isBlob, isValidStatusCode } = require_validation();
  var { mask: applyMask, toBuffer } = require_buffer_util();
  var kByteLength = /* @__PURE__ */ Symbol("kByteLength");
  var maskBuffer = Buffer.alloc(4);
  var RANDOM_POOL_SIZE = 8 * 1024;
  var randomPool;
  var randomPoolPointer = RANDOM_POOL_SIZE;
  var DEFAULT = 0;
  var DEFLATING = 1;
  var GET_BLOB_DATA = 2;

  class Sender {
    constructor(socket, extensions, generateMask) {
      this._extensions = extensions || {};
      if (generateMask) {
        this._generateMask = generateMask;
        this._maskBuffer = Buffer.alloc(4);
      }
      this._socket = socket;
      this._firstFragment = true;
      this._compress = false;
      this._bufferedBytes = 0;
      this._queue = [];
      this._state = DEFAULT;
      this.onerror = NOOP;
      this[kWebSocket] = undefined;
    }
    static frame(data, options) {
      let mask;
      let merge = false;
      let offset = 2;
      let skipMasking = false;
      if (options.mask) {
        mask = options.maskBuffer || maskBuffer;
        if (options.generateMask) {
          options.generateMask(mask);
        } else {
          if (randomPoolPointer === RANDOM_POOL_SIZE) {
            if (randomPool === undefined) {
              randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
            }
            randomFillSync(randomPool, 0, RANDOM_POOL_SIZE);
            randomPoolPointer = 0;
          }
          mask[0] = randomPool[randomPoolPointer++];
          mask[1] = randomPool[randomPoolPointer++];
          mask[2] = randomPool[randomPoolPointer++];
          mask[3] = randomPool[randomPoolPointer++];
        }
        skipMasking = (mask[0] | mask[1] | mask[2] | mask[3]) === 0;
        offset = 6;
      }
      let dataLength;
      if (typeof data === "string") {
        if ((!options.mask || skipMasking) && options[kByteLength] !== undefined) {
          dataLength = options[kByteLength];
        } else {
          data = Buffer.from(data);
          dataLength = data.length;
        }
      } else {
        dataLength = data.length;
        merge = options.mask && options.readOnly && !skipMasking;
      }
      let payloadLength = dataLength;
      if (dataLength >= 65536) {
        offset += 8;
        payloadLength = 127;
      } else if (dataLength > 125) {
        offset += 2;
        payloadLength = 126;
      }
      const target = Buffer.allocUnsafe(merge ? dataLength + offset : offset);
      target[0] = options.fin ? options.opcode | 128 : options.opcode;
      if (options.rsv1)
        target[0] |= 64;
      target[1] = payloadLength;
      if (payloadLength === 126) {
        target.writeUInt16BE(dataLength, 2);
      } else if (payloadLength === 127) {
        target[2] = target[3] = 0;
        target.writeUIntBE(dataLength, 4, 6);
      }
      if (!options.mask) {
        return dataLength ? [target, data] : [target];
      }
      target[1] |= 128;
      target[offset - 4] = mask[0];
      target[offset - 3] = mask[1];
      target[offset - 2] = mask[2];
      target[offset - 1] = mask[3];
      if (!dataLength)
        return [target];
      if (skipMasking)
        return [target, data];
      if (merge) {
        applyMask(data, mask, target, offset, dataLength);
        return [target];
      }
      applyMask(data, mask, data, 0, dataLength);
      return [target, data];
    }
    close(code, data, mask, cb) {
      let buf;
      if (code === undefined) {
        buf = EMPTY_BUFFER;
      } else if (typeof code !== "number" || !isValidStatusCode(code)) {
        throw new TypeError("First argument must be a valid error code number");
      } else if (data === undefined || !data.length) {
        buf = Buffer.allocUnsafe(2);
        buf.writeUInt16BE(code, 0);
      } else {
        const length = Buffer.byteLength(data);
        if (length > 123) {
          throw new RangeError("The message must not be greater than 123 bytes");
        }
        buf = Buffer.allocUnsafe(2 + length);
        buf.writeUInt16BE(code, 0);
        if (typeof data === "string") {
          buf.write(data, 2);
        } else if (isUint8Array(data)) {
          buf.set(data, 2);
        } else {
          throw new TypeError("Second argument must be a string or a Uint8Array");
        }
      }
      const options = {
        [kByteLength]: buf.length,
        fin: true,
        generateMask: this._generateMask,
        mask,
        maskBuffer: this._maskBuffer,
        opcode: 8,
        readOnly: false,
        rsv1: false
      };
      if (this._state !== DEFAULT) {
        this.enqueue([this.dispatch, buf, false, options, cb]);
      } else {
        this.sendFrame(Sender.frame(buf, options), cb);
      }
    }
    ping(data, mask, cb) {
      let byteLength;
      let readOnly;
      if (typeof data === "string") {
        byteLength = Buffer.byteLength(data);
        readOnly = false;
      } else if (isBlob(data)) {
        byteLength = data.size;
        readOnly = false;
      } else {
        data = toBuffer(data);
        byteLength = data.length;
        readOnly = toBuffer.readOnly;
      }
      if (byteLength > 125) {
        throw new RangeError("The data size must not be greater than 125 bytes");
      }
      const options = {
        [kByteLength]: byteLength,
        fin: true,
        generateMask: this._generateMask,
        mask,
        maskBuffer: this._maskBuffer,
        opcode: 9,
        readOnly,
        rsv1: false
      };
      if (isBlob(data)) {
        if (this._state !== DEFAULT) {
          this.enqueue([this.getBlobData, data, false, options, cb]);
        } else {
          this.getBlobData(data, false, options, cb);
        }
      } else if (this._state !== DEFAULT) {
        this.enqueue([this.dispatch, data, false, options, cb]);
      } else {
        this.sendFrame(Sender.frame(data, options), cb);
      }
    }
    pong(data, mask, cb) {
      let byteLength;
      let readOnly;
      if (typeof data === "string") {
        byteLength = Buffer.byteLength(data);
        readOnly = false;
      } else if (isBlob(data)) {
        byteLength = data.size;
        readOnly = false;
      } else {
        data = toBuffer(data);
        byteLength = data.length;
        readOnly = toBuffer.readOnly;
      }
      if (byteLength > 125) {
        throw new RangeError("The data size must not be greater than 125 bytes");
      }
      const options = {
        [kByteLength]: byteLength,
        fin: true,
        generateMask: this._generateMask,
        mask,
        maskBuffer: this._maskBuffer,
        opcode: 10,
        readOnly,
        rsv1: false
      };
      if (isBlob(data)) {
        if (this._state !== DEFAULT) {
          this.enqueue([this.getBlobData, data, false, options, cb]);
        } else {
          this.getBlobData(data, false, options, cb);
        }
      } else if (this._state !== DEFAULT) {
        this.enqueue([this.dispatch, data, false, options, cb]);
      } else {
        this.sendFrame(Sender.frame(data, options), cb);
      }
    }
    send(data, options, cb) {
      const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
      let opcode = options.binary ? 2 : 1;
      let rsv1 = options.compress;
      let byteLength;
      let readOnly;
      if (typeof data === "string") {
        byteLength = Buffer.byteLength(data);
        readOnly = false;
      } else if (isBlob(data)) {
        byteLength = data.size;
        readOnly = false;
      } else {
        data = toBuffer(data);
        byteLength = data.length;
        readOnly = toBuffer.readOnly;
      }
      if (this._firstFragment) {
        this._firstFragment = false;
        if (rsv1 && perMessageDeflate && perMessageDeflate.params[perMessageDeflate._isServer ? "server_no_context_takeover" : "client_no_context_takeover"]) {
          rsv1 = byteLength >= perMessageDeflate._threshold;
        }
        this._compress = rsv1;
      } else {
        rsv1 = false;
        opcode = 0;
      }
      if (options.fin)
        this._firstFragment = true;
      const opts = {
        [kByteLength]: byteLength,
        fin: options.fin,
        generateMask: this._generateMask,
        mask: options.mask,
        maskBuffer: this._maskBuffer,
        opcode,
        readOnly,
        rsv1
      };
      if (isBlob(data)) {
        if (this._state !== DEFAULT) {
          this.enqueue([this.getBlobData, data, this._compress, opts, cb]);
        } else {
          this.getBlobData(data, this._compress, opts, cb);
        }
      } else if (this._state !== DEFAULT) {
        this.enqueue([this.dispatch, data, this._compress, opts, cb]);
      } else {
        this.dispatch(data, this._compress, opts, cb);
      }
    }
    getBlobData(blob, compress, options, cb) {
      this._bufferedBytes += options[kByteLength];
      this._state = GET_BLOB_DATA;
      blob.arrayBuffer().then((arrayBuffer) => {
        if (this._socket.destroyed) {
          const err = new Error("The socket was closed while the blob was being read");
          process.nextTick(callCallbacks, this, err, cb);
          return;
        }
        this._bufferedBytes -= options[kByteLength];
        const data = toBuffer(arrayBuffer);
        if (!compress) {
          this._state = DEFAULT;
          this.sendFrame(Sender.frame(data, options), cb);
          this.dequeue();
        } else {
          this.dispatch(data, compress, options, cb);
        }
      }).catch((err) => {
        process.nextTick(onError, this, err, cb);
      });
    }
    dispatch(data, compress, options, cb) {
      if (!compress) {
        this.sendFrame(Sender.frame(data, options), cb);
        return;
      }
      const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
      this._bufferedBytes += options[kByteLength];
      this._state = DEFLATING;
      perMessageDeflate.compress(data, options.fin, (_, buf) => {
        if (this._socket.destroyed) {
          const err = new Error("The socket was closed while data was being compressed");
          callCallbacks(this, err, cb);
          return;
        }
        this._bufferedBytes -= options[kByteLength];
        this._state = DEFAULT;
        options.readOnly = false;
        this.sendFrame(Sender.frame(buf, options), cb);
        this.dequeue();
      });
    }
    dequeue() {
      while (this._state === DEFAULT && this._queue.length) {
        const params = this._queue.shift();
        this._bufferedBytes -= params[3][kByteLength];
        Reflect.apply(params[0], this, params.slice(1));
      }
    }
    enqueue(params) {
      this._bufferedBytes += params[3][kByteLength];
      this._queue.push(params);
    }
    sendFrame(list, cb) {
      if (list.length === 2) {
        this._socket.cork();
        this._socket.write(list[0]);
        this._socket.write(list[1], cb);
        this._socket.uncork();
      } else {
        this._socket.write(list[0], cb);
      }
    }
  }
  module.exports = Sender;
  function callCallbacks(sender, err, cb) {
    if (typeof cb === "function")
      cb(err);
    for (let i = 0;i < sender._queue.length; i++) {
      const params = sender._queue[i];
      const callback = params[params.length - 1];
      if (typeof callback === "function")
        callback(err);
    }
  }
  function onError(sender, err, cb) {
    callCallbacks(sender, err, cb);
    sender.onerror(err);
  }
});

// node_modules/ws/lib/event-target.js
var require_event_target = __commonJS(function(exports, module) {
  var { kForOnEventAttribute, kListener } = require_constants();
  var kCode = /* @__PURE__ */ Symbol("kCode");
  var kData = /* @__PURE__ */ Symbol("kData");
  var kError = /* @__PURE__ */ Symbol("kError");
  var kMessage = /* @__PURE__ */ Symbol("kMessage");
  var kReason = /* @__PURE__ */ Symbol("kReason");
  var kTarget = /* @__PURE__ */ Symbol("kTarget");
  var kType = /* @__PURE__ */ Symbol("kType");
  var kWasClean = /* @__PURE__ */ Symbol("kWasClean");

  class Event {
    constructor(type) {
      this[kTarget] = null;
      this[kType] = type;
    }
    get target() {
      return this[kTarget];
    }
    get type() {
      return this[kType];
    }
  }
  Object.defineProperty(Event.prototype, "target", { enumerable: true });
  Object.defineProperty(Event.prototype, "type", { enumerable: true });

  class CloseEvent extends Event {
    constructor(type, options = {}) {
      super(type);
      this[kCode] = options.code === undefined ? 0 : options.code;
      this[kReason] = options.reason === undefined ? "" : options.reason;
      this[kWasClean] = options.wasClean === undefined ? false : options.wasClean;
    }
    get code() {
      return this[kCode];
    }
    get reason() {
      return this[kReason];
    }
    get wasClean() {
      return this[kWasClean];
    }
  }
  Object.defineProperty(CloseEvent.prototype, "code", { enumerable: true });
  Object.defineProperty(CloseEvent.prototype, "reason", { enumerable: true });
  Object.defineProperty(CloseEvent.prototype, "wasClean", { enumerable: true });

  class ErrorEvent extends Event {
    constructor(type, options = {}) {
      super(type);
      this[kError] = options.error === undefined ? null : options.error;
      this[kMessage] = options.message === undefined ? "" : options.message;
    }
    get error() {
      return this[kError];
    }
    get message() {
      return this[kMessage];
    }
  }
  Object.defineProperty(ErrorEvent.prototype, "error", { enumerable: true });
  Object.defineProperty(ErrorEvent.prototype, "message", { enumerable: true });

  class MessageEvent extends Event {
    constructor(type, options = {}) {
      super(type);
      this[kData] = options.data === undefined ? null : options.data;
    }
    get data() {
      return this[kData];
    }
  }
  Object.defineProperty(MessageEvent.prototype, "data", { enumerable: true });
  var EventTarget = {
    addEventListener(type, handler, options = {}) {
      for (const listener of this.listeners(type)) {
        if (!options[kForOnEventAttribute] && listener[kListener] === handler && !listener[kForOnEventAttribute]) {
          return;
        }
      }
      let wrapper;
      if (type === "message") {
        wrapper = function onMessage(data, isBinary) {
          const event = new MessageEvent("message", {
            data: isBinary ? data : data.toString()
          });
          event[kTarget] = this;
          callListener(handler, this, event);
        };
      } else if (type === "close") {
        wrapper = function onClose(code, message) {
          const event = new CloseEvent("close", {
            code,
            reason: message.toString(),
            wasClean: this._closeFrameReceived && this._closeFrameSent
          });
          event[kTarget] = this;
          callListener(handler, this, event);
        };
      } else if (type === "error") {
        wrapper = function onError(error) {
          const event = new ErrorEvent("error", {
            error,
            message: error.message
          });
          event[kTarget] = this;
          callListener(handler, this, event);
        };
      } else if (type === "open") {
        wrapper = function onOpen() {
          const event = new Event("open");
          event[kTarget] = this;
          callListener(handler, this, event);
        };
      } else {
        return;
      }
      wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
      wrapper[kListener] = handler;
      if (options.once) {
        this.once(type, wrapper);
      } else {
        this.on(type, wrapper);
      }
    },
    removeEventListener(type, handler) {
      for (const listener of this.listeners(type)) {
        if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
          this.removeListener(type, listener);
          break;
        }
      }
    }
  };
  module.exports = {
    CloseEvent,
    ErrorEvent,
    Event,
    EventTarget,
    MessageEvent
  };
  function callListener(listener, thisArg, event) {
    if (typeof listener === "object" && listener.handleEvent) {
      listener.handleEvent.call(listener, event);
    } else {
      listener.call(thisArg, event);
    }
  }
});

// node_modules/ws/lib/extension.js
var require_extension = __commonJS(function(exports, module) {
  var { tokenChars } = require_validation();
  function push(dest, name, elem) {
    if (dest[name] === undefined)
      dest[name] = [elem];
    else
      dest[name].push(elem);
  }
  function parse(header) {
    const offers = Object.create(null);
    let params = Object.create(null);
    let mustUnescape = false;
    let isEscaping = false;
    let inQuotes = false;
    let extensionName;
    let paramName;
    let start = -1;
    let code = -1;
    let end = -1;
    let i = 0;
    for (;i < header.length; i++) {
      code = header.charCodeAt(i);
      if (extensionName === undefined) {
        if (end === -1 && tokenChars[code] === 1) {
          if (start === -1)
            start = i;
        } else if (i !== 0 && (code === 32 || code === 9)) {
          if (end === -1 && start !== -1)
            end = i;
        } else if (code === 59 || code === 44) {
          if (start === -1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (end === -1)
            end = i;
          const name = header.slice(start, end);
          if (code === 44) {
            push(offers, name, params);
            params = Object.create(null);
          } else {
            extensionName = name;
          }
          start = end = -1;
        } else {
          throw new SyntaxError(`Unexpected character at index ${i}`);
        }
      } else if (paramName === undefined) {
        if (end === -1 && tokenChars[code] === 1) {
          if (start === -1)
            start = i;
        } else if (code === 32 || code === 9) {
          if (end === -1 && start !== -1)
            end = i;
        } else if (code === 59 || code === 44) {
          if (start === -1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (end === -1)
            end = i;
          push(params, header.slice(start, end), true);
          if (code === 44) {
            push(offers, extensionName, params);
            params = Object.create(null);
            extensionName = undefined;
          }
          start = end = -1;
        } else if (code === 61 && start !== -1 && end === -1) {
          paramName = header.slice(start, i);
          start = end = -1;
        } else {
          throw new SyntaxError(`Unexpected character at index ${i}`);
        }
      } else {
        if (isEscaping) {
          if (tokenChars[code] !== 1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (start === -1)
            start = i;
          else if (!mustUnescape)
            mustUnescape = true;
          isEscaping = false;
        } else if (inQuotes) {
          if (tokenChars[code] === 1) {
            if (start === -1)
              start = i;
          } else if (code === 34 && start !== -1) {
            inQuotes = false;
            end = i;
          } else if (code === 92) {
            isEscaping = true;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else if (code === 34 && header.charCodeAt(i - 1) === 61) {
          inQuotes = true;
        } else if (end === -1 && tokenChars[code] === 1) {
          if (start === -1)
            start = i;
        } else if (start !== -1 && (code === 32 || code === 9)) {
          if (end === -1)
            end = i;
        } else if (code === 59 || code === 44) {
          if (start === -1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (end === -1)
            end = i;
          let value = header.slice(start, end);
          if (mustUnescape) {
            value = value.replace(/\\/g, "");
            mustUnescape = false;
          }
          push(params, paramName, value);
          if (code === 44) {
            push(offers, extensionName, params);
            params = Object.create(null);
            extensionName = undefined;
          }
          paramName = undefined;
          start = end = -1;
        } else {
          throw new SyntaxError(`Unexpected character at index ${i}`);
        }
      }
    }
    if (start === -1 || inQuotes || code === 32 || code === 9) {
      throw new SyntaxError("Unexpected end of input");
    }
    if (end === -1)
      end = i;
    const token = header.slice(start, end);
    if (extensionName === undefined) {
      push(offers, token, params);
    } else {
      if (paramName === undefined) {
        push(params, token, true);
      } else if (mustUnescape) {
        push(params, paramName, token.replace(/\\/g, ""));
      } else {
        push(params, paramName, token);
      }
      push(offers, extensionName, params);
    }
    return offers;
  }
  function format(extensions) {
    return Object.keys(extensions).map((extension) => {
      let configurations = extensions[extension];
      if (!Array.isArray(configurations))
        configurations = [configurations];
      return configurations.map((params) => {
        return [extension].concat(Object.keys(params).map((k) => {
          let values = params[k];
          if (!Array.isArray(values))
            values = [values];
          return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
        })).join("; ");
      }).join(", ");
    }).join(", ");
  }
  module.exports = { format, parse };
});

// node_modules/ws/lib/websocket.js
var require_websocket = __commonJS(function(exports, module) {
  var EventEmitter = __require("events");
  var https = __require("https");
  var http = __require("http");
  var net = __require("net");
  var querystring = __require("querystring");
  var tls = __require("tls");
  var { randomBytes, createHash } = __require("crypto");
  var { Duplex, Readable } = __require("stream");
  var { URL: URL2 } = __require("url");
  var PerMessageDeflate = require_permessage_deflate();
  var Receiver = require_receiver();
  var Sender = require_sender();
  var { isBlob } = require_validation();
  var {
    BINARY_TYPES,
    CLOSE_TIMEOUT,
    EMPTY_BUFFER,
    GUID,
    kForOnEventAttribute,
    kListener,
    kStatusCode,
    kWebSocket,
    NOOP
  } = require_constants();
  var {
    EventTarget: { addEventListener, removeEventListener }
  } = require_event_target();
  var { format, parse } = require_extension();
  var { toBuffer } = require_buffer_util();
  var kAborted = /* @__PURE__ */ Symbol("kAborted");
  var protocolVersions = [8, 13];
  var readyStates = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
  var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;

  class WebSocket extends EventEmitter {
    constructor(address, protocols, options) {
      super();
      this._binaryType = BINARY_TYPES[0];
      this._closeCode = 1006;
      this._closeFrameReceived = false;
      this._closeFrameSent = false;
      this._closeMessage = EMPTY_BUFFER;
      this._closeTimer = null;
      this._errorEmitted = false;
      this._extensions = {};
      this._paused = false;
      this._protocol = "";
      this._readyState = WebSocket.CONNECTING;
      this._receiver = null;
      this._sender = null;
      this._socket = null;
      if (address !== null) {
        this._bufferedAmount = 0;
        this._isServer = false;
        this._redirects = 0;
        if (protocols === undefined) {
          if (!options || options.protocols === undefined) {
            protocols = [];
          } else if (Array.isArray(options.protocols)) {
            protocols = options.protocols;
          } else {
            protocols = [options.protocols];
          }
        } else if (!Array.isArray(protocols)) {
          if (typeof protocols === "object" && protocols !== null) {
            options = protocols;
            if (options.protocols === undefined) {
              protocols = [];
            } else if (Array.isArray(options.protocols)) {
              protocols = options.protocols;
            } else {
              protocols = [options.protocols];
            }
          } else {
            protocols = [protocols];
          }
        }
        options = initAsClient(this, address, protocols, options);
      } else {
        this._isServer = true;
      }
      if (options.autoPong) {
        this._autoPong = true;
        this._autoPongComplete = () => autoPongComplete(this);
        this._pendingAutoPongs = 0;
        this._maxPendingAutoPongs = options.maxPendingAutoPongs | 0;
      }
      this._closeTimeout = options.closeTimeout;
    }
    get binaryType() {
      return this._binaryType;
    }
    set binaryType(type) {
      if (!BINARY_TYPES.includes(type))
        return;
      this._binaryType = type;
      if (this._receiver)
        this._receiver._binaryType = type;
    }
    get bufferedAmount() {
      if (!this._socket)
        return this._bufferedAmount;
      return this._socket._writableState.length + this._sender._bufferedBytes;
    }
    get extensions() {
      return Object.keys(this._extensions).join();
    }
    get isPaused() {
      return this._paused;
    }
    get onclose() {
      return null;
    }
    get onerror() {
      return null;
    }
    get onopen() {
      return null;
    }
    get onmessage() {
      return null;
    }
    get protocol() {
      return this._protocol;
    }
    get readyState() {
      return this._readyState;
    }
    get url() {
      return this._url;
    }
    setSocket(socket, head, options) {
      const receiver = new Receiver({
        allowSynchronousEvents: options.allowSynchronousEvents,
        binaryType: this.binaryType,
        extensions: this._extensions,
        isServer: this._isServer,
        maxBufferedChunks: options.maxBufferedChunks,
        maxFragments: options.maxFragments,
        maxPayload: options.maxPayload,
        skipUTF8Validation: options.skipUTF8Validation
      });
      const sender = new Sender(socket, this._extensions, options.generateMask);
      this._receiver = receiver;
      this._sender = sender;
      this._socket = socket;
      receiver[kWebSocket] = this;
      sender[kWebSocket] = this;
      socket[kWebSocket] = this;
      receiver.on("conclude", receiverOnConclude);
      receiver.on("drain", receiverOnDrain);
      receiver.on("error", receiverOnError);
      receiver.on("message", receiverOnMessage);
      receiver.on("ping", receiverOnPing);
      receiver.on("pong", receiverOnPong);
      sender.onerror = senderOnError;
      if (socket.setTimeout)
        socket.setTimeout(0);
      if (socket.setNoDelay)
        socket.setNoDelay();
      if (head.length > 0)
        socket.unshift(head);
      socket.on("close", socketOnClose);
      socket.on("data", socketOnData);
      socket.on("end", socketOnEnd);
      socket.on("error", socketOnError);
      this._readyState = WebSocket.OPEN;
      this.emit("open");
    }
    emitClose() {
      if (!this._socket) {
        this._readyState = WebSocket.CLOSED;
        this.emit("close", this._closeCode, this._closeMessage);
        return;
      }
      if (this._extensions[PerMessageDeflate.extensionName]) {
        this._extensions[PerMessageDeflate.extensionName].cleanup();
      }
      this._receiver.removeAllListeners();
      this._readyState = WebSocket.CLOSED;
      this.emit("close", this._closeCode, this._closeMessage);
    }
    close(code, data) {
      if (this.readyState === WebSocket.CLOSED)
        return;
      if (this.readyState === WebSocket.CONNECTING) {
        const msg = "WebSocket was closed before the connection was established";
        abortHandshake(this, this._req, msg);
        return;
      }
      if (this.readyState === WebSocket.CLOSING) {
        if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) {
          this._socket.end();
        }
        return;
      }
      this._sender.close(code, data, !this._isServer, (err) => {
        if (err)
          return;
        this._closeFrameSent = true;
        if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) {
          this._socket.end();
        }
      });
      this._readyState = WebSocket.CLOSING;
      setCloseTimer(this);
    }
    pause() {
      if (this.readyState === WebSocket.CONNECTING || this.readyState === WebSocket.CLOSED) {
        return;
      }
      this._paused = true;
      this._socket.pause();
    }
    ping(data, mask, cb) {
      if (this.readyState === WebSocket.CONNECTING) {
        throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
      }
      if (typeof data === "function") {
        cb = data;
        data = mask = undefined;
      } else if (typeof mask === "function") {
        cb = mask;
        mask = undefined;
      }
      if (typeof data === "number")
        data = data.toString();
      if (this.readyState !== WebSocket.OPEN) {
        sendAfterClose(this, data, cb);
        return;
      }
      if (mask === undefined)
        mask = !this._isServer;
      this._sender.ping(data || EMPTY_BUFFER, mask, cb);
    }
    pong(data, mask, cb) {
      if (this.readyState === WebSocket.CONNECTING) {
        throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
      }
      if (typeof data === "function") {
        cb = data;
        data = mask = undefined;
      } else if (typeof mask === "function") {
        cb = mask;
        mask = undefined;
      }
      if (typeof data === "number")
        data = data.toString();
      if (this.readyState !== WebSocket.OPEN) {
        sendAfterClose(this, data, cb);
        return;
      }
      if (mask === undefined)
        mask = !this._isServer;
      this._sender.pong(data || EMPTY_BUFFER, mask, cb);
    }
    resume() {
      if (this.readyState === WebSocket.CONNECTING || this.readyState === WebSocket.CLOSED) {
        return;
      }
      this._paused = false;
      if (!this._receiver._writableState.needDrain)
        this._socket.resume();
    }
    send(data, options, cb) {
      if (this.readyState === WebSocket.CONNECTING) {
        throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
      }
      if (typeof options === "function") {
        cb = options;
        options = {};
      }
      if (typeof data === "number")
        data = data.toString();
      if (this.readyState !== WebSocket.OPEN) {
        sendAfterClose(this, data, cb);
        return;
      }
      const opts = {
        binary: typeof data !== "string",
        mask: !this._isServer,
        compress: true,
        fin: true,
        ...options
      };
      if (!this._extensions[PerMessageDeflate.extensionName]) {
        opts.compress = false;
      }
      this._sender.send(data || EMPTY_BUFFER, opts, cb);
    }
    terminate() {
      if (this.readyState === WebSocket.CLOSED)
        return;
      if (this.readyState === WebSocket.CONNECTING) {
        const msg = "WebSocket was closed before the connection was established";
        abortHandshake(this, this._req, msg);
        return;
      }
      if (this._socket) {
        this._readyState = WebSocket.CLOSING;
        this._socket.destroy();
      }
    }
  }
  Object.defineProperty(WebSocket, "CONNECTING", {
    enumerable: true,
    value: readyStates.indexOf("CONNECTING")
  });
  Object.defineProperty(WebSocket.prototype, "CONNECTING", {
    enumerable: true,
    value: readyStates.indexOf("CONNECTING")
  });
  Object.defineProperty(WebSocket, "OPEN", {
    enumerable: true,
    value: readyStates.indexOf("OPEN")
  });
  Object.defineProperty(WebSocket.prototype, "OPEN", {
    enumerable: true,
    value: readyStates.indexOf("OPEN")
  });
  Object.defineProperty(WebSocket, "CLOSING", {
    enumerable: true,
    value: readyStates.indexOf("CLOSING")
  });
  Object.defineProperty(WebSocket.prototype, "CLOSING", {
    enumerable: true,
    value: readyStates.indexOf("CLOSING")
  });
  Object.defineProperty(WebSocket, "CLOSED", {
    enumerable: true,
    value: readyStates.indexOf("CLOSED")
  });
  Object.defineProperty(WebSocket.prototype, "CLOSED", {
    enumerable: true,
    value: readyStates.indexOf("CLOSED")
  });
  [
    "binaryType",
    "bufferedAmount",
    "extensions",
    "isPaused",
    "protocol",
    "readyState",
    "url"
  ].forEach((property) => {
    Object.defineProperty(WebSocket.prototype, property, { enumerable: true });
  });
  ["open", "error", "close", "message"].forEach((method) => {
    Object.defineProperty(WebSocket.prototype, `on${method}`, {
      enumerable: true,
      get() {
        for (const listener of this.listeners(method)) {
          if (listener[kForOnEventAttribute])
            return listener[kListener];
        }
        return null;
      },
      set(handler) {
        for (const listener of this.listeners(method)) {
          if (listener[kForOnEventAttribute]) {
            this.removeListener(method, listener);
            break;
          }
        }
        if (typeof handler !== "function")
          return;
        this.addEventListener(method, handler, {
          [kForOnEventAttribute]: true
        });
      }
    });
  });
  WebSocket.prototype.addEventListener = addEventListener;
  WebSocket.prototype.removeEventListener = removeEventListener;
  module.exports = WebSocket;
  function initAsClient(websocket, address, protocols, options) {
    const opts = {
      allowSynchronousEvents: true,
      autoPong: true,
      closeTimeout: CLOSE_TIMEOUT,
      protocolVersion: protocolVersions[1],
      maxBufferedChunks: 256 * 1024,
      maxFragments: 16 * 1024,
      maxPayload: 100 * 1024 * 1024,
      maxPendingAutoPongs: 60,
      skipUTF8Validation: false,
      perMessageDeflate: true,
      followRedirects: false,
      maxRedirects: 10,
      ...options,
      socketPath: undefined,
      hostname: undefined,
      protocol: undefined,
      protocols: undefined,
      timeout: undefined,
      method: "GET",
      host: undefined,
      path: undefined,
      port: undefined
    };
    if (!protocolVersions.includes(opts.protocolVersion)) {
      throw new RangeError(`Unsupported protocol version: ${opts.protocolVersion} ` + `(supported versions: ${protocolVersions.join(", ")})`);
    }
    let parsedUrl;
    if (address instanceof URL2) {
      parsedUrl = address;
    } else {
      try {
        parsedUrl = new URL2(address);
      } catch {
        throw new SyntaxError(`Invalid URL: ${address}`);
      }
    }
    if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
      parsedUrl = new URL2(parsedUrl);
      parsedUrl.protocol = parsedUrl.protocol === "http:" ? "ws:" : "wss:";
    }
    websocket._url = parsedUrl.href;
    const isSecure = parsedUrl.protocol === "wss:";
    const isIpcUrl = parsedUrl.protocol === "ws+unix:";
    let invalidUrlMessage;
    if (parsedUrl.protocol !== "ws:" && !isSecure && !isIpcUrl) {
      invalidUrlMessage = `The URL's protocol must be one of "ws:", "wss:", ` + '"http:", "https:", or "ws+unix:"';
    } else if (isIpcUrl && !parsedUrl.pathname) {
      invalidUrlMessage = "The URL's pathname is empty";
    } else if (parsedUrl.hash) {
      invalidUrlMessage = "The URL contains a fragment identifier";
    }
    if (invalidUrlMessage) {
      const err = new SyntaxError(invalidUrlMessage);
      if (websocket._redirects === 0) {
        throw err;
      } else {
        emitErrorAndClose(websocket, err);
        return;
      }
    }
    const defaultPort = isSecure ? 443 : 80;
    const key = randomBytes(16).toString("base64");
    const request3 = isSecure ? https.request : http.request;
    const protocolSet = new Set;
    let perMessageDeflate;
    opts.createConnection = opts.createConnection || (isSecure ? tlsConnect : netConnect);
    opts.defaultPort = opts.defaultPort || defaultPort;
    opts.port = parsedUrl.port || defaultPort;
    opts.host = parsedUrl.hostname.startsWith("[") ? parsedUrl.hostname.slice(1, -1) : parsedUrl.hostname;
    opts.headers = {
      ...opts.headers,
      "Sec-WebSocket-Version": opts.protocolVersion,
      "Sec-WebSocket-Key": key,
      Connection: "Upgrade",
      Upgrade: "websocket"
    };
    opts.path = parsedUrl.pathname + parsedUrl.search;
    opts.timeout = opts.handshakeTimeout;
    if (opts.perMessageDeflate) {
      perMessageDeflate = new PerMessageDeflate({
        ...opts.perMessageDeflate,
        isServer: false,
        maxPayload: opts.maxPayload
      });
      opts.headers["Sec-WebSocket-Extensions"] = format({
        [PerMessageDeflate.extensionName]: perMessageDeflate.offer()
      });
    }
    if (protocols.length) {
      for (const protocol of protocols) {
        if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) {
          throw new SyntaxError("An invalid or duplicated subprotocol was specified");
        }
        protocolSet.add(protocol);
      }
      opts.headers["Sec-WebSocket-Protocol"] = protocols.join(",");
    }
    if (opts.origin) {
      if (opts.protocolVersion < 13) {
        opts.headers["Sec-WebSocket-Origin"] = opts.origin;
      } else {
        opts.headers.Origin = opts.origin;
      }
    }
    if (parsedUrl.username || parsedUrl.password) {
      const username = querystring.unescape(parsedUrl.username);
      const password = querystring.unescape(parsedUrl.password);
      opts.auth = `${username}:${password}`;
    }
    if (isIpcUrl) {
      const i = opts.path.indexOf(":");
      if (i === -1) {
        opts.socketPath = opts.path;
        opts.path = "";
      } else {
        opts.socketPath = opts.path.slice(0, i);
        opts.path = opts.path.slice(i + 1);
      }
    }
    let req;
    if (opts.followRedirects) {
      if (websocket._redirects === 0) {
        websocket._originalIpc = isIpcUrl;
        websocket._originalSecure = isSecure;
        websocket._originalHostOrSocketPath = isIpcUrl ? opts.socketPath : parsedUrl.host;
        const headers = options && options.headers;
        options = { ...options, headers: {} };
        if (headers) {
          for (const [key, value] of Object.entries(headers)) {
            options.headers[key.toLowerCase()] = value;
          }
        }
      } else if (websocket.listenerCount("redirect") === 0) {
        const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
        if (!isSameHost || websocket._originalSecure && !isSecure) {
          delete opts.headers.authorization;
          delete opts.headers.cookie;
          if (!isSameHost)
            delete opts.headers.host;
          opts.auth = undefined;
        }
      }
      if (opts.auth && !options.headers.authorization) {
        options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
      }
      try {
        req = websocket._req = request3(opts);
      } catch (err) {
        if (websocket._redirects === 0)
          throw err;
        emitErrorAndClose(websocket, err);
        return;
      }
      if (websocket._redirects) {
        websocket.emit("redirect", websocket.url, req);
      }
    } else {
      req = websocket._req = request3(opts);
    }
    if (opts.timeout) {
      req.on("timeout", () => {
        abortHandshake(websocket, req, "Opening handshake has timed out");
      });
    }
    req.on("error", (err) => {
      if (req === null || req[kAborted])
        return;
      req = websocket._req = null;
      emitErrorAndClose(websocket, err);
    });
    req.on("information", (info) => {
      if (req[kAborted])
        return;
      abortHandshake(websocket, req, `Unexpected server response: ${info.statusCode}`);
    });
    req.on("response", (res) => {
      if (req[kAborted])
        return;
      const location = res.headers.location;
      const statusCode = res.statusCode;
      if (location && opts.followRedirects && statusCode >= 300 && statusCode < 400) {
        if (++websocket._redirects > opts.maxRedirects) {
          abortHandshake(websocket, req, "Maximum redirects exceeded");
          return;
        }
        req.abort();
        let addr;
        try {
          addr = new URL2(location, address);
        } catch (e) {
          const err = new SyntaxError(`Invalid URL: ${location}`);
          emitErrorAndClose(websocket, err);
          return;
        }
        initAsClient(websocket, addr, protocols, options);
      } else if (!websocket.emit("unexpected-response", req, res)) {
        abortHandshake(websocket, req, `Unexpected server response: ${res.statusCode}`);
      }
    });
    req.on("upgrade", (res, socket, head) => {
      if (req[kAborted])
        return;
      websocket.emit("upgrade", res);
      if (websocket.readyState !== WebSocket.CONNECTING)
        return;
      req = websocket._req = null;
      const upgrade = res.headers.upgrade;
      if (upgrade === undefined || upgrade.toLowerCase() !== "websocket") {
        abortHandshake(websocket, socket, "Invalid Upgrade header");
        return;
      }
      const digest = createHash("sha1").update(key + GUID).digest("base64");
      if (res.headers["sec-websocket-accept"] !== digest) {
        abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Accept header");
        return;
      }
      const serverProt = res.headers["sec-websocket-protocol"];
      let protError;
      if (serverProt !== undefined) {
        if (!protocolSet.size) {
          protError = "Server sent a subprotocol but none was requested";
        } else if (!protocolSet.has(serverProt)) {
          protError = "Server sent an invalid subprotocol";
        }
      } else if (protocolSet.size) {
        protError = "Server sent no subprotocol";
      }
      if (protError) {
        abortHandshake(websocket, socket, protError);
        return;
      }
      if (serverProt)
        websocket._protocol = serverProt;
      const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
      if (secWebSocketExtensions !== undefined) {
        if (!perMessageDeflate) {
          const message = "Server sent a Sec-WebSocket-Extensions header but no extension " + "was requested";
          abortHandshake(websocket, socket, message);
          return;
        }
        let extensions;
        try {
          extensions = parse(secWebSocketExtensions);
        } catch (err) {
          const message = "Invalid Sec-WebSocket-Extensions header";
          abortHandshake(websocket, socket, message);
          return;
        }
        const extensionNames = Object.keys(extensions);
        if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate.extensionName) {
          const message = "Server indicated an extension that was not requested";
          abortHandshake(websocket, socket, message);
          return;
        }
        try {
          perMessageDeflate.accept(extensions[PerMessageDeflate.extensionName]);
        } catch (err) {
          const message = "Invalid Sec-WebSocket-Extensions header";
          abortHandshake(websocket, socket, message);
          return;
        }
        websocket._extensions[PerMessageDeflate.extensionName] = perMessageDeflate;
      }
      websocket.setSocket(socket, head, {
        allowSynchronousEvents: opts.allowSynchronousEvents,
        generateMask: opts.generateMask,
        maxBufferedChunks: opts.maxBufferedChunks,
        maxFragments: opts.maxFragments,
        maxPayload: opts.maxPayload,
        skipUTF8Validation: opts.skipUTF8Validation
      });
    });
    if (opts.finishRequest) {
      opts.finishRequest(req, websocket);
    } else {
      req.end();
    }
    return opts;
  }
  function emitErrorAndClose(websocket, err) {
    websocket._readyState = WebSocket.CLOSING;
    websocket._errorEmitted = true;
    websocket.emit("error", err);
    websocket.emitClose();
  }
  function netConnect(options) {
    options.path = options.socketPath;
    return net.connect(options);
  }
  function tlsConnect(options) {
    options.path = undefined;
    if (!options.servername && options.servername !== "") {
      options.servername = net.isIP(options.host) ? "" : options.host;
    }
    return tls.connect(options);
  }
  function abortHandshake(websocket, stream, message) {
    websocket._readyState = WebSocket.CLOSING;
    const err = new Error(message);
    Error.captureStackTrace(err, abortHandshake);
    if (stream.setHeader) {
      stream[kAborted] = true;
      stream.abort();
      if (stream.socket && !stream.socket.destroyed) {
        stream.socket.destroy();
      }
      process.nextTick(emitErrorAndClose, websocket, err);
    } else {
      stream.destroy(err);
      stream.once("error", websocket.emit.bind(websocket, "error"));
      stream.once("close", websocket.emitClose.bind(websocket));
    }
  }
  function sendAfterClose(websocket, data, cb) {
    if (data) {
      const length = isBlob(data) ? data.size : toBuffer(data).length;
      if (websocket._socket)
        websocket._sender._bufferedBytes += length;
      else
        websocket._bufferedAmount += length;
    }
    if (cb) {
      const err = new Error(`WebSocket is not open: readyState ${websocket.readyState} ` + `(${readyStates[websocket.readyState]})`);
      process.nextTick(cb, err);
    }
  }
  function receiverOnConclude(code, reason) {
    const websocket = this[kWebSocket];
    websocket._closeFrameReceived = true;
    websocket._closeCode = code;
    if (reason.length === 0) {
      websocket._closeMessage = EMPTY_BUFFER;
    } else {
      websocket._closeMessage = Buffer.allocUnsafeSlow(reason.length);
      websocket._closeMessage.set(reason);
    }
    if (websocket._socket[kWebSocket] === undefined)
      return;
    websocket._socket.removeListener("data", socketOnData);
    process.nextTick(resume, websocket._socket);
    if (code === 1005)
      websocket.close();
    else
      websocket.close(code, reason);
  }
  function receiverOnDrain() {
    const websocket = this[kWebSocket];
    if (!websocket.isPaused)
      websocket._socket.resume();
  }
  function receiverOnError(err) {
    const websocket = this[kWebSocket];
    if (websocket._socket[kWebSocket] !== undefined) {
      websocket._socket.removeListener("data", socketOnData);
      process.nextTick(resume, websocket._socket);
      websocket.close(err[kStatusCode]);
    }
    if (!websocket._errorEmitted) {
      websocket._errorEmitted = true;
      websocket.emit("error", err);
    }
  }
  function receiverOnFinish() {
    this[kWebSocket].emitClose();
  }
  function receiverOnMessage(data, isBinary) {
    this[kWebSocket].emit("message", data, isBinary);
  }
  function receiverOnPing(data) {
    const websocket = this[kWebSocket];
    if (websocket._autoPong && websocket.readyState === WebSocket.OPEN) {
      if (websocket._maxPendingAutoPongs > 0 && websocket._pendingAutoPongs >= websocket._maxPendingAutoPongs) {
        websocket.terminate();
      } else {
        websocket._pendingAutoPongs++;
        websocket.pong(data, !this._isServer, websocket._autoPongComplete);
      }
    }
    websocket.emit("ping", data);
  }
  function autoPongComplete(websocket) {
    websocket._pendingAutoPongs--;
  }
  function receiverOnPong(data) {
    this[kWebSocket].emit("pong", data);
  }
  function resume(stream) {
    stream.resume();
  }
  function senderOnError(err) {
    const websocket = this[kWebSocket];
    if (websocket.readyState === WebSocket.CLOSED)
      return;
    if (websocket.readyState === WebSocket.OPEN) {
      websocket._readyState = WebSocket.CLOSING;
      setCloseTimer(websocket);
    }
    this._socket.end();
    if (!websocket._errorEmitted) {
      websocket._errorEmitted = true;
      websocket.emit("error", err);
    }
  }
  function setCloseTimer(websocket) {
    websocket._closeTimer = setTimeout(websocket._socket.destroy.bind(websocket._socket), websocket._closeTimeout);
  }
  function socketOnClose() {
    const websocket = this[kWebSocket];
    this.removeListener("close", socketOnClose);
    this.removeListener("data", socketOnData);
    this.removeListener("end", socketOnEnd);
    websocket._readyState = WebSocket.CLOSING;
    if (!this._readableState.endEmitted && !websocket._closeFrameReceived && !websocket._receiver._writableState.errorEmitted && this._readableState.length !== 0) {
      const chunk = this.read(this._readableState.length);
      websocket._receiver.write(chunk);
    }
    websocket._receiver.end();
    this[kWebSocket] = undefined;
    clearTimeout(websocket._closeTimer);
    if (websocket._receiver._writableState.finished || websocket._receiver._writableState.errorEmitted) {
      websocket.emitClose();
    } else {
      websocket._receiver.on("error", receiverOnFinish);
      websocket._receiver.on("finish", receiverOnFinish);
    }
  }
  function socketOnData(chunk) {
    if (!this[kWebSocket]._receiver.write(chunk)) {
      this.pause();
    }
  }
  function socketOnEnd() {
    const websocket = this[kWebSocket];
    websocket._readyState = WebSocket.CLOSING;
    websocket._receiver.end();
    this.end();
  }
  function socketOnError() {
    const websocket = this[kWebSocket];
    this.removeListener("error", socketOnError);
    this.on("error", NOOP);
    if (websocket) {
      websocket._readyState = WebSocket.CLOSING;
      this.destroy();
    }
  }
});

// node_modules/ws/lib/stream.js
var require_stream = __commonJS(function(exports, module) {
  var WebSocket = require_websocket();
  var { Duplex } = __require("stream");
  function emitClose(stream) {
    stream.emit("close");
  }
  function duplexOnEnd() {
    if (!this.destroyed && this._writableState.finished) {
      this.destroy();
    }
  }
  function duplexOnError(err) {
    this.removeListener("error", duplexOnError);
    this.destroy();
    if (this.listenerCount("error") === 0) {
      this.emit("error", err);
    }
  }
  function createWebSocketStream(ws, options) {
    let terminateOnDestroy = true;
    const duplex = new Duplex({
      ...options,
      autoDestroy: false,
      emitClose: false,
      objectMode: false,
      writableObjectMode: false
    });
    ws.on("message", function message(msg, isBinary) {
      const data = !isBinary && duplex._readableState.objectMode ? msg.toString() : msg;
      if (!duplex.push(data))
        ws.pause();
    });
    ws.once("error", function error(err) {
      if (duplex.destroyed)
        return;
      terminateOnDestroy = false;
      duplex.destroy(err);
    });
    ws.once("close", function close() {
      if (duplex.destroyed)
        return;
      duplex.push(null);
    });
    duplex._destroy = function(err, callback) {
      if (ws.readyState === ws.CLOSED) {
        callback(err);
        process.nextTick(emitClose, duplex);
        return;
      }
      let called = false;
      ws.once("error", function error(err) {
        called = true;
        callback(err);
      });
      ws.once("close", function close() {
        if (!called)
          callback(err);
        process.nextTick(emitClose, duplex);
      });
      if (terminateOnDestroy)
        ws.terminate();
    };
    duplex._final = function(callback) {
      if (ws.readyState === ws.CONNECTING) {
        ws.once("open", function open() {
          duplex._final(callback);
        });
        return;
      }
      if (ws._socket === null)
        return;
      if (ws._socket._writableState.finished) {
        callback();
        if (duplex._readableState.endEmitted)
          duplex.destroy();
      } else {
        ws._socket.once("finish", function finish() {
          callback();
        });
        ws.close();
      }
    };
    duplex._read = function() {
      if (ws.isPaused)
        ws.resume();
    };
    duplex._write = function(chunk, encoding, callback) {
      if (ws.readyState === ws.CONNECTING) {
        ws.once("open", function open() {
          duplex._write(chunk, encoding, callback);
        });
        return;
      }
      ws.send(chunk, callback);
    };
    duplex.on("end", duplexOnEnd);
    duplex.on("error", duplexOnError);
    return duplex;
  }
  module.exports = createWebSocketStream;
});

// node_modules/ws/lib/subprotocol.js
var require_subprotocol = __commonJS(function(exports, module) {
  var { tokenChars } = require_validation();
  function parse(header) {
    const protocols = new Set;
    let start = -1;
    let end = -1;
    let i = 0;
    for (i;i < header.length; i++) {
      const code = header.charCodeAt(i);
      if (end === -1 && tokenChars[code] === 1) {
        if (start === -1)
          start = i;
      } else if (i !== 0 && (code === 32 || code === 9)) {
        if (end === -1 && start !== -1)
          end = i;
      } else if (code === 44) {
        if (start === -1) {
          throw new SyntaxError(`Unexpected character at index ${i}`);
        }
        if (end === -1)
          end = i;
        const protocol = header.slice(start, end);
        if (protocols.has(protocol)) {
          throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
        }
        protocols.add(protocol);
        start = end = -1;
      } else {
        throw new SyntaxError(`Unexpected character at index ${i}`);
      }
    }
    if (start === -1 || end !== -1) {
      throw new SyntaxError("Unexpected end of input");
    }
    const protocol = header.slice(start, i);
    if (protocols.has(protocol)) {
      throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
    }
    protocols.add(protocol);
    return protocols;
  }
  module.exports = { parse };
});

// node_modules/ws/lib/websocket-server.js
var require_websocket_server = __commonJS(function(exports, module) {
  var EventEmitter = __require("events");
  var http = __require("http");
  var { Duplex } = __require("stream");
  var { createHash } = __require("crypto");
  var extension = require_extension();
  var PerMessageDeflate = require_permessage_deflate();
  var subprotocol = require_subprotocol();
  var WebSocket = require_websocket();
  var { CLOSE_TIMEOUT, GUID, kWebSocket } = require_constants();
  var keyRegex = /^[+/0-9A-Za-z]{22}==$/;
  var RUNNING = 0;
  var CLOSING = 1;
  var CLOSED = 2;

  class WebSocketServer extends EventEmitter {
    constructor(options, callback) {
      super();
      options = {
        allowSynchronousEvents: true,
        autoPong: true,
        maxBufferedChunks: 256 * 1024,
        maxFragments: 16 * 1024,
        maxPayload: 100 * 1024 * 1024,
        maxPendingAutoPongs: 60,
        skipUTF8Validation: false,
        perMessageDeflate: false,
        handleProtocols: null,
        clientTracking: true,
        closeTimeout: CLOSE_TIMEOUT,
        verifyClient: null,
        noServer: false,
        backlog: null,
        server: null,
        host: null,
        path: null,
        port: null,
        WebSocket,
        ...options
      };
      if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) {
        throw new TypeError('One and only one of the "port", "server", or "noServer" options ' + "must be specified");
      }
      if (options.port != null) {
        this._server = http.createServer((req, res) => {
          const body = http.STATUS_CODES[426];
          res.writeHead(426, {
            Connection: "Upgrade",
            "Content-Length": body.length,
            "Content-Type": "text/plain",
            Upgrade: "websocket"
          });
          res.end(body);
        });
        this._server.listen(options.port, options.host, options.backlog, callback);
      } else if (options.server) {
        this._server = options.server;
      }
      if (this._server) {
        const emitConnection = this.emit.bind(this, "connection");
        this._removeListeners = addListeners(this._server, {
          listening: this.emit.bind(this, "listening"),
          error: this.emit.bind(this, "error"),
          upgrade: (req, socket, head) => {
            this.handleUpgrade(req, socket, head, emitConnection);
          }
        });
      }
      if (options.perMessageDeflate === true)
        options.perMessageDeflate = {};
      if (options.clientTracking) {
        this.clients = new Set;
        this._shouldEmitClose = false;
      }
      this.options = options;
      this._state = RUNNING;
    }
    address() {
      if (this.options.noServer) {
        throw new Error('The server is operating in "noServer" mode');
      }
      if (!this._server)
        return null;
      return this._server.address();
    }
    close(cb) {
      if (this._state === CLOSED) {
        if (cb) {
          this.once("close", () => {
            cb(new Error("The server is not running"));
          });
        }
        process.nextTick(emitClose, this);
        return;
      }
      if (cb)
        this.once("close", cb);
      if (this._state === CLOSING)
        return;
      this._state = CLOSING;
      if (this.options.noServer || this.options.server) {
        if (this._server) {
          this._removeListeners();
          this._removeListeners = this._server = null;
        }
        if (this.clients) {
          if (!this.clients.size) {
            process.nextTick(emitClose, this);
          } else {
            this._shouldEmitClose = true;
          }
        } else {
          process.nextTick(emitClose, this);
        }
      } else {
        const server = this._server;
        this._removeListeners();
        this._removeListeners = this._server = null;
        server.close(() => {
          emitClose(this);
        });
      }
    }
    shouldHandle(req) {
      if (this.options.path) {
        const index = req.url.indexOf("?");
        const pathname = index !== -1 ? req.url.slice(0, index) : req.url;
        if (pathname !== this.options.path)
          return false;
      }
      return true;
    }
    handleUpgrade(req, socket, head, cb) {
      socket.on("error", socketOnError);
      const key = req.headers["sec-websocket-key"];
      const upgrade = req.headers.upgrade;
      const version = req.headers["sec-websocket-version"];
      if (req.method !== "GET") {
        const message = "Invalid HTTP method";
        abortHandshakeOrEmitwsClientError(this, req, socket, 405, message, {
          Allow: "GET"
        });
        return;
      }
      if (upgrade === undefined || upgrade.toLowerCase() !== "websocket") {
        const message = "Invalid Upgrade header";
        abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
        return;
      }
      if (key === undefined || !keyRegex.test(key)) {
        const message = "Missing or invalid Sec-WebSocket-Key header";
        abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
        return;
      }
      if (version !== "13" && version !== "8") {
        const message = "Missing or invalid Sec-WebSocket-Version header";
        abortHandshakeOrEmitwsClientError(this, req, socket, 400, message, {
          "Sec-WebSocket-Version": "13, 8"
        });
        return;
      }
      if (!this.shouldHandle(req)) {
        abortHandshake(socket, 400);
        return;
      }
      const secWebSocketProtocol = req.headers["sec-websocket-protocol"];
      let protocols = new Set;
      if (secWebSocketProtocol !== undefined) {
        try {
          protocols = subprotocol.parse(secWebSocketProtocol);
        } catch (err) {
          const message = "Invalid Sec-WebSocket-Protocol header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
      }
      const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
      const extensions = {};
      if (this.options.perMessageDeflate && secWebSocketExtensions !== undefined) {
        const perMessageDeflate = new PerMessageDeflate({
          ...this.options.perMessageDeflate,
          isServer: true,
          maxPayload: this.options.maxPayload
        });
        try {
          const offers = extension.parse(secWebSocketExtensions);
          if (offers[PerMessageDeflate.extensionName]) {
            perMessageDeflate.accept(offers[PerMessageDeflate.extensionName]);
            extensions[PerMessageDeflate.extensionName] = perMessageDeflate;
          }
        } catch (err) {
          const message = "Invalid or unacceptable Sec-WebSocket-Extensions header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
      }
      if (this.options.verifyClient) {
        const info = {
          origin: req.headers[`${version === "8" ? "sec-websocket-origin" : "origin"}`],
          secure: !!(req.socket.authorized || req.socket.encrypted),
          req
        };
        if (this.options.verifyClient.length === 2) {
          this.options.verifyClient(info, (verified, code, message, headers) => {
            if (!verified) {
              return abortHandshake(socket, code || 401, message, headers);
            }
            this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
          });
          return;
        }
        if (!this.options.verifyClient(info))
          return abortHandshake(socket, 401);
      }
      this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
    }
    completeUpgrade(extensions, key, protocols, req, socket, head, cb) {
      if (!socket.readable || !socket.writable)
        return socket.destroy();
      if (socket[kWebSocket]) {
        throw new Error("server.handleUpgrade() was called more than once with the same " + "socket, possibly due to a misconfiguration");
      }
      if (this._state > RUNNING)
        return abortHandshake(socket, 503);
      const digest = createHash("sha1").update(key + GUID).digest("base64");
      const headers = [
        "HTTP/1.1 101 Switching Protocols",
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${digest}`
      ];
      const ws = new this.options.WebSocket(null, undefined, this.options);
      if (protocols.size) {
        const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
        if (protocol) {
          headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
          ws._protocol = protocol;
        }
      }
      if (extensions[PerMessageDeflate.extensionName]) {
        const params = extensions[PerMessageDeflate.extensionName].params;
        const value = extension.format({
          [PerMessageDeflate.extensionName]: [params]
        });
        headers.push(`Sec-WebSocket-Extensions: ${value}`);
        ws._extensions = extensions;
      }
      this.emit("headers", headers, req);
      socket.write(headers.concat(`\r
`).join(`\r
`));
      socket.removeListener("error", socketOnError);
      ws.setSocket(socket, head, {
        allowSynchronousEvents: this.options.allowSynchronousEvents,
        maxBufferedChunks: this.options.maxBufferedChunks,
        maxFragments: this.options.maxFragments,
        maxPayload: this.options.maxPayload,
        skipUTF8Validation: this.options.skipUTF8Validation
      });
      if (this.clients) {
        this.clients.add(ws);
        ws.on("close", () => {
          this.clients.delete(ws);
          if (this._shouldEmitClose && !this.clients.size) {
            process.nextTick(emitClose, this);
          }
        });
      }
      cb(ws, req);
    }
  }
  module.exports = WebSocketServer;
  function addListeners(server, map) {
    for (const event of Object.keys(map))
      server.on(event, map[event]);
    return function removeListeners() {
      for (const event of Object.keys(map)) {
        server.removeListener(event, map[event]);
      }
    };
  }
  function emitClose(server) {
    server._state = CLOSED;
    server.emit("close");
  }
  function socketOnError() {
    this.destroy();
  }
  function abortHandshake(socket, code, message, headers) {
    message = message || http.STATUS_CODES[code];
    headers = {
      Connection: "close",
      "Content-Type": "text/html",
      "Content-Length": Buffer.byteLength(message),
      ...headers
    };
    socket.once("finish", socket.destroy);
    socket.end(`HTTP/1.1 ${code} ${http.STATUS_CODES[code]}\r
` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join(`\r
`) + `\r
\r
` + message);
  }
  function abortHandshakeOrEmitwsClientError(server, req, socket, code, message, headers) {
    if (server.listenerCount("wsClientError")) {
      const err = new Error(message);
      Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);
      server.emit("wsClientError", err, socket, req);
    } else {
      abortHandshake(socket, code, message, headers);
    }
  }
});

// src/bridge/main.ts
import { readFileSync as readFileSync3 } from "node:fs";
import { Readable, Writable } from "node:stream";
import { pathToFileURL } from "node:url";

// node_modules/@agentclientprotocol/sdk/dist/core/jsonrpc.js
function isResponseMessage(value) {
  if (!isJsonRpcEnvelope(value) || "method" in value) {
    return false;
  }
  if (!("id" in value) || !isJsonRpcId(value["id"])) {
    return false;
  }
  const hasResult = Object.hasOwn(value, "result");
  const hasError = Object.hasOwn(value, "error");
  if (hasResult === hasError) {
    return false;
  }
  return !hasError || isErrorResponse(value["error"]);
}
function isRecord(value) {
  return typeof value === "object" && value !== null;
}
function isJsonRpcEnvelope(value) {
  return isRecord(value) && value["jsonrpc"] === "2.0";
}
function isJsonRpcId(value) {
  return value === null || typeof value === "string" || typeof value === "number" && Number.isFinite(value);
}
function isErrorResponse(value) {
  return isRecord(value) && typeof value["code"] === "number" && Number.isInteger(value["code"]) && typeof value["message"] === "string";
}
var nullIdResponders = new WeakSet;
class RequestError extends Error {
  code;
  data;
  constructor(code, message, data) {
    super(message);
    this.code = code;
    this.name = "RequestError";
    this.data = data;
  }
  static parseError(data, additionalMessage) {
    return new RequestError(-32700, `Parse error${additionalMessage ? `: ${additionalMessage}` : ""}`, data);
  }
  static invalidRequest(data, additionalMessage) {
    return new RequestError(-32600, `Invalid request${additionalMessage ? `: ${additionalMessage}` : ""}`, data);
  }
  static methodNotFound(method) {
    return new RequestError(-32601, `"Method not found": ${method}`, {
      method
    });
  }
  static invalidParams(data, additionalMessage) {
    return new RequestError(-32602, `Invalid params${additionalMessage ? `: ${additionalMessage}` : ""}`, data);
  }
  static internalError(data, additionalMessage) {
    return new RequestError(-32603, `Internal error${additionalMessage ? `: ${additionalMessage}` : ""}`, data);
  }
  static requestCancelled(data, additionalMessage) {
    return new RequestError(-32800, `Request cancelled${additionalMessage ? `: ${additionalMessage}` : ""}`, data);
  }
  static authRequired(data, additionalMessage) {
    return new RequestError(-32000, `Authentication required${additionalMessage ? `: ${additionalMessage}` : ""}`, data);
  }
  static resourceNotFound(uri) {
    return new RequestError(-32002, `Resource not found${uri ? `: ${uri}` : ""}`, uri && { uri });
  }
  static sessionNotFound(sessionId) {
    return new RequestError(-32002, "Resource not found", {
      sessionId
    });
  }
  static unsupportedProtocolVersion(requested, supported) {
    return new RequestError(-32022, "Unsupported protocol version", {
      requested,
      supported: [...supported]
    });
  }
  toResult() {
    return {
      error: {
        code: this.code,
        message: this.message,
        data: this.data
      }
    };
  }
  toErrorResponse() {
    return {
      code: this.code,
      message: this.message,
      data: this.data
    };
  }
}
function protocolErrorResponse(error) {
  return {
    jsonrpc: "2.0",
    id: null,
    error: error.toErrorResponse()
  };
}

// node_modules/@agentclientprotocol/sdk/dist/core/stream-limits.js
var DEFAULT_MAX_MESSAGE_BYTES = 32 * 1024 * 1024;

class MessageTooLargeError extends Error {
  maxMessageBytes;
  constructor(maxMessageBytes) {
    super(`Incoming ACP data exceeds the configured ${maxMessageBytes} byte limit`);
    this.maxMessageBytes = maxMessageBytes;
    this.name = "MessageTooLargeError";
  }
}
function resolveMaxMessageBytes(value) {
  const maxMessageBytes = value ?? DEFAULT_MAX_MESSAGE_BYTES;
  if (!Number.isSafeInteger(maxMessageBytes) || maxMessageBytes <= 0) {
    throw new RangeError("maxMessageBytes must be a positive safe integer");
  }
  return maxMessageBytes;
}

class MessageBuffer {
  #buffer = new Uint8Array(0);
  #length = 0;
  #maxMessageBytes;
  constructor(maxMessageBytes) {
    this.#maxMessageBytes = resolveMaxMessageBytes(maxMessageBytes);
  }
  get byteLength() {
    return this.#length;
  }
  get lastByte() {
    return this.#buffer[this.#length - 1];
  }
  #checkAppend(byteLength) {
    if (byteLength > this.#maxMessageBytes - this.#length) {
      this.clear();
      throw new MessageTooLargeError(this.#maxMessageBytes);
    }
  }
  append(bytes) {
    this.#checkAppend(bytes.byteLength);
    const length = this.#length + bytes.byteLength;
    if (length > this.#buffer.byteLength) {
      const capacity = Math.min(this.#maxMessageBytes, Math.max(length, this.#buffer.byteLength * 2, 1024));
      const buffer = new Uint8Array(capacity);
      buffer.set(this.#buffer.subarray(0, this.#length));
      this.#buffer = buffer;
    }
    this.#buffer.set(bytes, this.#length);
    this.#length = length;
  }
  take() {
    const bytes = this.#buffer.subarray(0, this.#length);
    this.clear();
    return bytes;
  }
  clear() {
    this.#buffer = new Uint8Array(0);
    this.#length = 0;
  }
}

// node_modules/@agentclientprotocol/sdk/dist/core/line-buffer.js
var newline = 10;
var carriageReturn = 13;

class LineBuffer {
  #pending;
  #maxMessageBytes;
  #splitOnCarriageReturn;
  #afterCarriageReturn = false;
  constructor(maxMessageBytes, { splitOnCarriageReturn = false } = {}) {
    this.#maxMessageBytes = resolveMaxMessageBytes(maxMessageBytes);
    this.#pending = new MessageBuffer(Math.min(Number.MAX_SAFE_INTEGER, this.#maxMessageBytes + 1));
    this.#splitOnCarriageReturn = splitOnCarriageReturn;
  }
  *push(chunk) {
    let start = 0;
    if (this.#afterCarriageReturn && chunk.byteLength > 0) {
      this.#afterCarriageReturn = false;
      if (chunk[0] === newline) {
        start = 1;
      }
    }
    let newlineIndex = chunk.indexOf(newline, start);
    let carriageReturnIndex = this.#splitOnCarriageReturn ? chunk.indexOf(carriageReturn, start) : -1;
    while (newlineIndex !== -1 || carriageReturnIndex !== -1) {
      if (carriageReturnIndex === -1 || newlineIndex !== -1 && newlineIndex < carriageReturnIndex) {
        yield this.#takeLine(chunk.subarray(start, newlineIndex));
        start = newlineIndex + 1;
        newlineIndex = chunk.indexOf(newline, start);
      } else {
        yield this.#takeLine(chunk.subarray(start, carriageReturnIndex));
        start = carriageReturnIndex + 1;
        if (start === chunk.byteLength) {
          this.#afterCarriageReturn = true;
        } else if (chunk[start] === newline) {
          start++;
          newlineIndex = chunk.indexOf(newline, start);
        }
        carriageReturnIndex = chunk.indexOf(carriageReturn, start);
      }
    }
    if (start < chunk.byteLength) {
      const tail = chunk.subarray(start);
      this.#checkLine(tail);
      this.#pending.append(tail);
    }
  }
  flush() {
    this.#afterCarriageReturn = false;
    if (this.#pending.byteLength === 0) {
      return;
    }
    return stripCarriageReturn(this.#pending.take());
  }
  clear() {
    this.#afterCarriageReturn = false;
    this.#pending.clear();
  }
  #takeLine(tail) {
    this.#checkLine(tail);
    if (this.#pending.byteLength === 0) {
      return stripCarriageReturn(tail);
    }
    this.#pending.append(tail);
    return stripCarriageReturn(this.#pending.take());
  }
  #checkLine(tail) {
    const lastByte = tail.byteLength > 0 ? tail[tail.byteLength - 1] : this.#pending.lastByte;
    const byteLength = this.#pending.byteLength + tail.byteLength - (lastByte === carriageReturn ? 1 : 0);
    if (byteLength > this.#maxMessageBytes) {
      this.clear();
      throw new MessageTooLargeError(this.#maxMessageBytes);
    }
  }
}
function stripCarriageReturn(line) {
  return line[line.byteLength - 1] === carriageReturn ? line.subarray(0, -1) : line;
}

// node_modules/@agentclientprotocol/sdk/dist/core/stream.js
function failureAfterQueued() {
  let waiting;
  return {
    fail(controller, error) {
      if (waiting) {
        return;
      }
      if ((controller.desiredSize ?? 1) > 0) {
        controller.error(error);
      } else {
        waiting = { error };
      }
    },
    pull(controller) {
      if (waiting) {
        controller.error(waiting.error);
      }
    }
  };
}
function ndJsonStream(output, input, options = {}) {
  const maxMessageBytes = resolveMaxMessageBytes(options.maxMessageBytes);
  const textEncoder = new TextEncoder;
  const textDecoder = new TextDecoder;
  let cancelled = false;
  let inputReader;
  let outputWrite = Promise.resolve();
  const failure = failureAfterQueued();
  const writeJson = (message) => {
    const content = JSON.stringify(message) + `
`;
    const write = outputWrite.then(async () => {
      const writer = output.getWriter();
      try {
        await writer.write(textEncoder.encode(content));
      } finally {
        writer.releaseLock();
      }
    });
    outputWrite = write.catch(() => {});
    return write;
  };
  const readable = new ReadableStream({
    async start(controller) {
      const lines = new LineBuffer(maxMessageBytes);
      const enqueueLine = async (lineBytes) => {
        const trimmedLine = textDecoder.decode(lineBytes).trim();
        if (!trimmedLine) {
          return;
        }
        let message;
        try {
          message = JSON.parse(trimmedLine);
        } catch {
          await writeJson(protocolErrorResponse(RequestError.parseError()));
          return;
        }
        if (Array.isArray(message)) {
          await writeJson(protocolErrorResponse(RequestError.invalidRequest(undefined, "JSON-RPC batches are not supported")));
        } else if (isRecord(message)) {
          controller.enqueue(message);
        } else {
          await writeJson(protocolErrorResponse(RequestError.invalidRequest(message)));
        }
      };
      const reader = input.getReader();
      inputReader = reader;
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (cancelled) {
            return;
          }
          if (done) {
            break;
          }
          if (!value) {
            continue;
          }
          for (const line of lines.push(value)) {
            await enqueueLine(line);
            if (cancelled) {
              return;
            }
          }
        }
        if (cancelled) {
          return;
        }
        const lastLine = lines.flush();
        if (lastLine) {
          await enqueueLine(lastLine);
        }
      } catch (err) {
        if (cancelled) {
          return;
        }
        failure.fail(controller, err);
        reader.cancel(err).catch(() => {});
        return;
      } finally {
        lines.clear();
        if (inputReader === reader) {
          inputReader = undefined;
        }
        reader.releaseLock();
      }
      if (cancelled) {
        return;
      }
      controller.close();
    },
    pull(controller) {
      failure.pull(controller);
    },
    cancel(reason) {
      cancelled = true;
      return inputReader?.cancel(reason);
    }
  });
  const writable = new WritableStream({
    write(message) {
      return writeJson(message);
    }
  });
  return { readable, writable };
}
// node_modules/@agentclientprotocol/sdk/dist/v1/stable/acp.js
function ndJsonStream2(output, input, options) {
  return ndJsonStream(output, input, options);
}

// node_modules/@agentclientprotocol/sdk/dist/v1/unstable/schema/index.js
var AGENT_METHODS = {
  initialize: "initialize",
  authenticate: "authenticate",
  providers_list: "providers/list",
  providers_set: "providers/set",
  providers_disable: "providers/disable",
  session_new: "session/new",
  session_load: "session/load",
  session_set_mode: "session/set_mode",
  session_set_config_option: "session/set_config_option",
  session_prompt: "session/prompt",
  session_cancel: "session/cancel",
  mcp_message: "mcp/message",
  session_list: "session/list",
  session_delete: "session/delete",
  session_fork: "session/fork",
  session_archive: "session/archive",
  session_unarchive: "session/unarchive",
  session_status: "session/status",
  session_options: "session/options",
  session_set_title: "session/set_title",
  session_resume: "session/resume",
  session_close: "session/close",
  logout: "logout",
  auth_status: "auth/status",
  quota_status: "quota/status"
};

// node_modules/@agentclientprotocol/sdk/dist/v2/unstable/schema/index.js
var AGENT_METHODS2 = {
  initialize: "initialize",
  auth_login: "auth/login",
  providers_list: "providers/list",
  providers_set: "providers/set",
  providers_disable: "providers/disable",
  session_new: "session/new",
  session_set_config_option: "session/set_config_option",
  session_prompt: "session/prompt",
  session_cancel: "session/cancel",
  mcp_message: "mcp/message",
  session_list: "session/list",
  session_delete: "session/delete",
  session_fork: "session/fork",
  session_rewind: "session/rewind",
  session_archive: "session/archive",
  session_unarchive: "session/unarchive",
  session_status: "session/status",
  session_options: "session/options",
  session_set_title: "session/set_title",
  session_resume: "session/resume",
  session_close: "session/close",
  tool_call_cancel: "tool_call/cancel",
  terminal_cancel: "terminal/cancel",
  auth_logout: "auth/logout",
  auth_status: "auth/status",
  quota_status: "quota/status"
};

// node_modules/@agentclientprotocol/sdk/dist/transports/protocol.js
var HEADER_CONNECTION_ID = "Acp-Connection-Id";
var HEADER_SESSION_ID = "Acp-Session-Id";
var EVENT_STREAM_MIME_TYPE = "text/event-stream";
var JSON_MIME_TYPE = "application/json";
var SESSION_SCOPED_METHODS = new Set([
  AGENT_METHODS.session_archive,
  AGENT_METHODS.session_cancel,
  AGENT_METHODS.session_close,
  AGENT_METHODS.session_delete,
  AGENT_METHODS.session_fork,
  AGENT_METHODS.session_load,
  AGENT_METHODS.session_prompt,
  AGENT_METHODS.session_resume,
  AGENT_METHODS.session_set_config_option,
  AGENT_METHODS.session_set_mode,
  AGENT_METHODS.session_set_title,
  AGENT_METHODS.session_status,
  AGENT_METHODS.session_unarchive,
  AGENT_METHODS2.session_rewind,
  AGENT_METHODS2.terminal_cancel,
  AGENT_METHODS2.tool_call_cancel
]);
function sessionIdFromParams(params) {
  if (!isRecord(params)) {
    return;
  }
  const sessionId = params["sessionId"];
  return typeof sessionId === "string" ? sessionId : undefined;
}
function sessionIdFromMessageParams(message) {
  return "method" in message ? sessionIdFromParams(message.params) : undefined;
}
function sessionIdFromResponseResult(message) {
  if (!isResponseMessage(message) || !("result" in message)) {
    return;
  }
  if (!isRecord(message.result)) {
    return;
  }
  const sessionId = message.result["sessionId"];
  return typeof sessionId === "string" ? sessionId : undefined;
}
function isInitializeRequest(msg) {
  return msg.jsonrpc === "2.0" && "id" in msg && "method" in msg && msg.method === AGENT_METHODS.initialize;
}
function messageIdKey(id) {
  if (typeof id === "string") {
    return `string:${id}`;
  }
  if (typeof id === "number") {
    return `number:${id}`;
  }
  if (id === null) {
    return "null";
  }
  return;
}

// node_modules/@agentclientprotocol/sdk/dist/transports/cookie-store.js
class MemoryAcpCookieStore {
  cookies = new Map;
  store(headers) {
    for (const value of setCookieHeaders(headers)) {
      const cookie = parseSetCookie(value);
      if (!cookie) {
        continue;
      }
      this.cookies.set(cookie.name, cookie.value);
    }
  }
  apply(headers) {
    const merged = mergeCookieHeaders(this.cookieHeader(), headers.get("Cookie"));
    if (merged) {
      headers.set("Cookie", merged);
    }
  }
  clear() {
    this.cookies.clear();
  }
  cookieHeader() {
    return this.cookies.size === 0 ? undefined : Array.from(this.cookies).map(([name, value]) => `${name}=${value}`).join("; ");
  }
}
function setCookieHeaders(headers) {
  const getSetCookie = headers.getSetCookie;
  if (typeof getSetCookie === "function") {
    return getSetCookie.call(headers).flatMap(splitSetCookieHeader);
  }
  const setCookie = headers.get("Set-Cookie");
  return setCookie ? splitSetCookieHeader(setCookie) : [];
}
function splitSetCookieHeader(header) {
  return header.split(/,(?=\s*[^;,\s]+=)/).map((value) => value.trim()).filter((value) => value.length > 0);
}
function parseSetCookie(header) {
  const pair = header.split(";", 1)[0];
  const separator = pair.indexOf("=");
  if (separator <= 0) {
    return;
  }
  const name = pair.slice(0, separator).trim();
  if (!name) {
    return;
  }
  return {
    name,
    value: pair.slice(separator + 1).trim()
  };
}
function mergeCookieHeaders(managedCookieHeader, callerCookieHeader) {
  const cookies = new Map;
  for (const cookie of parseCookieHeader(managedCookieHeader)) {
    cookies.set(cookie.name, cookie.value);
  }
  for (const cookie of parseCookieHeader(callerCookieHeader ?? undefined)) {
    cookies.set(cookie.name, cookie.value);
  }
  return cookies.size === 0 ? undefined : Array.from(cookies).map(([name, value]) => `${name}=${value}`).join("; ");
}
function parseCookieHeader(header) {
  if (!header) {
    return [];
  }
  return header.split(";").map(parseCookiePair).filter((cookie) => cookie !== undefined);
}
function parseCookiePair(value) {
  const separator = value.indexOf("=");
  if (separator <= 0) {
    return;
  }
  const name = value.slice(0, separator).trim();
  if (!name) {
    return;
  }
  return {
    name,
    value: value.slice(separator + 1).trim()
  };
}

// node_modules/@agentclientprotocol/sdk/dist/transports/sse.js
var dataPrefix = new TextEncoder().encode("data:");
var dataSeparator = new Uint8Array([10]);
var maxLineOverhead = 9;
async function* parseSseStream(body, maxMessageBytes = DEFAULT_MAX_MESSAGE_BYTES) {
  const decoder = new TextDecoder("utf-8", { ignoreBOM: true });
  const eventData = new MessageBuffer(maxMessageBytes);
  const lines = new LineBuffer(Math.min(Number.MAX_SAFE_INTEGER, maxMessageBytes + maxLineOverhead), { splitOnCarriageReturn: true });
  const reader = body.getReader();
  let hasData = false;
  let firstLine = true;
  let finished = false;
  let cancelReason;
  const takeEvent = () => {
    if (!hasData) {
      return;
    }
    hasData = false;
    return parseSseEvent(decoder.decode(eventData.take()));
  };
  const consumeLine = (line) => {
    if (firstLine) {
      firstLine = false;
      if (line[0] === 239 && line[1] === 187 && line[2] === 191) {
        line = line.subarray(3);
      }
    }
    if (line.byteLength === 0) {
      return takeEvent();
    }
    if (!dataPrefix.every((byte, index) => line[index] === byte)) {
      return;
    }
    const value = line.subarray(dataPrefix.byteLength + (line[dataPrefix.byteLength] === 32 ? 1 : 0));
    if (hasData) {
      eventData.append(dataSeparator);
    }
    eventData.append(value);
    hasData = true;
    return;
  };
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) {
        finished = true;
        break;
      }
      for (const lineBytes of lines.push(chunk.value)) {
        const msg = consumeLine(lineBytes);
        if (msg) {
          yield msg;
        }
      }
    }
    const lastLine = lines.flush();
    if (lastLine) {
      const msg = consumeLine(lastLine);
      if (msg) {
        yield msg;
      }
    }
    const msg = takeEvent();
    if (msg) {
      yield msg;
    }
  } catch (error) {
    cancelReason = error instanceof MessageTooLargeError && error.maxMessageBytes !== maxMessageBytes ? new MessageTooLargeError(maxMessageBytes) : error;
    throw cancelReason;
  } finally {
    lines.clear();
    eventData.clear();
    if (!finished) {
      reader.cancel(cancelReason).catch(() => {});
    }
    reader.releaseLock();
  }
}
function parseSseEvent(data) {
  if (!data.trim()) {
    return;
  }
  try {
    const parsed = JSON.parse(data);
    if (isRecord(parsed) && !Array.isArray(parsed)) {
      return parsed;
    }
    console.warn("Skipping SSE payload that is not a JSON object");
    return;
  } catch {
    console.warn(`Failed to parse SSE JSON payload (${data.length} characters)`);
    return;
  }
}
// node_modules/@agentclientprotocol/sdk/dist/transports/http-stream.js
var CONNECTION_LANE = /* @__PURE__ */ Symbol("connection");
var CANCEL_REQUEST_METHOD = "$/cancel_request";
var SESSION_REATTACH_METHODS = new Set([
  AGENT_METHODS.session_load,
  AGENT_METHODS.session_resume
]);
var CONNECTION_FAILURE_STATUSES = new Set([
  401,
  403,
  404,
  410
]);
var CLOSE_TIMEOUT_MS = 1e4;
var MAX_HTTP_ERROR_BODY_BYTES = 8 * 1024;
function createHttpStream(serverUrl, options = {}) {
  return new HttpStreamTransport(serverUrl, options).stream;
}

class HttpStreamTransport {
  serverUrl;
  stream;
  fetchImpl;
  headers;
  maxMessageBytes;
  cookiePolicy;
  cookieStore;
  ownsCookieStore;
  abortController = new AbortController;
  knownSessions = new Set;
  sessionSse = new Map;
  pendingResponseSessions = new Map;
  pendingSessionRequests = new Map;
  sessionErrors = new Map;
  writeLanes = new Map;
  outboundRequestLanes = new Map;
  readableController;
  readableFailure = failureAfterQueued();
  connectionId;
  requestPostAborts = new Set;
  isClosed = false;
  closing;
  drainController = new AbortController;
  isReadableCancelled = false;
  hasDiscardedMessages = false;
  failure;
  constructor(serverUrl, options) {
    this.serverUrl = serverUrl;
    this.maxMessageBytes = resolveMaxMessageBytes(options.maxMessageBytes);
    this.fetchImpl = resolveFetch(options.fetch);
    this.headers = options.headers ?? {};
    this.cookiePolicy = options.cookies ?? "include";
    this.cookieStore = options.cookieStore ?? new MemoryAcpCookieStore;
    this.ownsCookieStore = options.cookieStore === undefined;
    this.stream = {
      readable: new ReadableStream({
        start: (controller) => {
          this.readableController = controller;
        },
        pull: (controller) => {
          this.readableFailure.pull(controller);
        },
        cancel: () => {
          this.isReadableCancelled = true;
          return this.closeAfterDraining();
        }
      }),
      writable: new WritableStream({
        start: (controller) => {
          controller.signal?.addEventListener("abort", () => this.stop(), {
            once: true
          });
        },
        write: (message) => this.writeMessage(message),
        close: () => this.closeAfterDraining(),
        abort: () => this.close()
      })
    };
  }
  get isDraining() {
    return this.drainController.signal.aborted;
  }
  async writeMessage(message) {
    if (this.isClosed) {
      throw this.failure?.error ?? new Error("ACP HTTP stream is closed");
    }
    if (this.isDraining && isOutgoingRequest(message)) {
      throw new Error("ACP HTTP stream is closing");
    }
    if (!this.connectionId) {
      await this.postInitialize(message);
      return;
    }
    this.queueConnectedMessage(message);
  }
  queueConnectedMessage(message) {
    let body;
    try {
      body = JSON.stringify(message);
    } catch (error) {
      this.errorReadable(error);
      throw error;
    }
    const sessionId = this.sessionIdForOutboundMessage(message);
    const queued = toQueuedMessage(message, body, sessionId);
    const lane = sessionId ?? this.laneForSessionlessMessage(message);
    const requestKey = queued.kind === "request" ? messageIdKey(queued.id) : undefined;
    if (requestKey) {
      this.outboundRequestLanes.set(requestKey, lane);
    }
    const previous = this.writeLanes.get(lane) ?? Promise.resolve();
    const next = previous.then(async () => {
      try {
        await this.postConnectedMessage(queued);
      } catch (error) {
        if (queued.kind !== "request") {
          this.hasDiscardedMessages = true;
        }
        this.errorReadable(error);
      } finally {
        if (requestKey) {
          this.outboundRequestLanes.delete(requestKey);
        }
        if (this.writeLanes.get(lane) === next) {
          this.writeLanes.delete(lane);
        }
      }
    });
    this.writeLanes.set(lane, next);
  }
  laneForSessionlessMessage(message) {
    if (!("method" in message) || "id" in message || message.method !== CANCEL_REQUEST_METHOD || !isRecord(message.params)) {
      return CONNECTION_LANE;
    }
    const requestId = message.params["requestId"];
    const requestKey = typeof requestId === "string" || typeof requestId === "number" || requestId === null ? messageIdKey(requestId) : undefined;
    return (requestKey && this.outboundRequestLanes.get(requestKey)) ?? CONNECTION_LANE;
  }
  async postInitialize(message) {
    let cleanupConnectionId;
    try {
      if (!isInitializeRequest(message)) {
        throw new Error("ACP HTTP stream first message must be initialize");
      }
      const response = await this.fetchRequest({
        method: "POST",
        headers: {
          "Content-Type": JSON_MIME_TYPE
        },
        body: JSON.stringify(message),
        signal: this.abortController.signal
      });
      if (!response.ok) {
        throw await httpError("ACP initialize failed", response, this.maxMessageBytes);
      }
      const connectionId = response.headers.get(HEADER_CONNECTION_ID) ?? undefined;
      cleanupConnectionId = connectionId;
      this.throwIfClosed();
      const body = JSON.parse(await readResponseText(response, this.maxMessageBytes));
      this.throwIfClosed();
      if (!isResponseMessage(body)) {
        throw new Error("ACP initialize response was not a JSON-RPC response");
      }
      const responseIdKey = messageIdKey(body.id);
      const requestIdKey = "id" in message ? messageIdKey(message.id) : undefined;
      if (responseIdKey !== requestIdKey) {
        throw new Error("ACP initialize response id did not match initialize request");
      }
      if (!connectionId && !("error" in body)) {
        throw new Error("ACP initialize response missing Acp-Connection-Id");
      }
      this.connectionId = connectionId;
      this.openConnectionSse();
      this.enqueue(body);
    } catch (error) {
      if (this.isClosed && cleanupConnectionId) {
        await this.deleteConnection(cleanupConnectionId).catch(() => {
          return;
        });
        this.clearOwnedCookieStore();
      } else {
        this.errorReadable(error, cleanupConnectionId);
      }
      throw error;
    }
  }
  throwIfClosed() {
    if (this.isClosed) {
      throw new Error("ACP HTTP stream is closed");
    }
  }
  async postConnectedMessage(queued) {
    const { body, sessionId } = queued;
    const isRequest = queued.kind === "request";
    this.throwIfClosed();
    const connectionId = this.connectionId;
    if (!connectionId) {
      throw new Error("ACP HTTP stream is not initialized");
    }
    if (isRequest && this.isDraining) {
      return;
    }
    if (sessionId) {
      if (queued.kind !== "response" && SESSION_REATTACH_METHODS.has(queued.method)) {
        this.sessionErrors.delete(sessionId);
      }
      try {
        const ready = this.openSessionSse(sessionId);
        await (isRequest ? this.untilReadyOrDraining(ready) : ready);
      } catch (error) {
        if (!isSessionConflict(error)) {
          throw error;
        }
        this.dropSessionMessage(queued, error);
        return;
      }
      this.throwIfClosed();
      if (isRequest && this.isDraining) {
        return;
      }
    }
    const pendingSessionRequestKey = sessionId && queued.kind === "request" ? messageIdKey(queued.id) : undefined;
    if (sessionId && pendingSessionRequestKey && queued.kind === "request") {
      this.pendingSessionRequests.set(pendingSessionRequestKey, {
        sessionId,
        id: queued.id
      });
    }
    const requestPostAbort = isRequest ? new AbortController : undefined;
    if (requestPostAbort) {
      this.requestPostAborts.add(requestPostAbort);
    }
    try {
      const response = await this.fetchRequest({
        method: "POST",
        headers: {
          "Content-Type": JSON_MIME_TYPE,
          [HEADER_CONNECTION_ID]: connectionId,
          ...sessionId ? { [HEADER_SESSION_ID]: sessionId } : {}
        },
        body,
        signal: requestPostAbort?.signal ?? this.abortController.signal
      });
      if (!response.ok) {
        throw await httpError("ACP POST failed", response, Math.min(this.maxMessageBytes, MAX_HTTP_ERROR_BODY_BYTES), { truncate: true });
      }
      response.body?.cancel().catch(() => {});
      if (queued.kind === "response") {
        const key = messageIdKey(queued.id);
        if (key) {
          this.pendingResponseSessions.delete(key);
        }
      }
    } catch (error) {
      const isStillPending = pendingSessionRequestKey ? this.pendingSessionRequests.delete(pendingSessionRequestKey) : true;
      if (requestPostAbort?.signal.aborted) {
        return;
      }
      if (sessionId && isSessionConflict(error)) {
        this.failSession(sessionId, error);
        this.dropSessionMessage(queued, error);
        return;
      }
      if (error instanceof HttpResponseError && !CONNECTION_FAILURE_STATUSES.has(error.status) && queued.kind === "request") {
        if (isStillPending) {
          this.enqueueRequestError(queued.id, error);
        }
        return;
      }
      this.errorReadable(error);
      throw error;
    } finally {
      if (requestPostAbort) {
        this.requestPostAborts.delete(requestPostAbort);
      }
    }
  }
  untilReadyOrDraining(ready) {
    const { signal } = this.drainController;
    if (signal.aborted) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const onDrain = () => resolve();
      signal.addEventListener("abort", onDrain, { once: true });
      ready.then(resolve, reject).finally(() => {
        signal.removeEventListener("abort", onDrain);
      });
    });
  }
  sessionIdForOutboundMessage(message) {
    const paramsSessionId = sessionIdFromMessageParams(message);
    if (paramsSessionId) {
      return paramsSessionId;
    }
    if (!("id" in message) || "method" in message) {
      return;
    }
    const key = messageIdKey(message.id);
    return key ? this.pendingResponseSessions.get(key) : undefined;
  }
  openConnectionSse() {
    const connectionId = this.connectionId;
    if (!connectionId) {
      return;
    }
    this.openSse({
      [HEADER_CONNECTION_ID]: connectionId
    }, this.abortController.signal);
  }
  openSessionSse(sessionId) {
    const failure = this.sessionErrors.get(sessionId);
    if (failure) {
      return Promise.reject(failure);
    }
    const existing = this.sessionSse.get(sessionId);
    if (existing) {
      return existing.ready;
    }
    if (this.knownSessions.has(sessionId)) {
      return Promise.resolve();
    }
    const connectionId = this.connectionId;
    if (!connectionId) {
      return Promise.resolve();
    }
    let isReadySettled = false;
    let resolveReady = () => {};
    let rejectReady = () => {};
    const ready = new Promise((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    });
    const settleReady = (callback) => {
      if (isReadySettled) {
        return;
      }
      isReadySettled = true;
      callback();
    };
    ready.catch(() => {
      return;
    });
    const abortController = new AbortController;
    const abortSessionSse = () => abortController.abort();
    this.abortController.signal.addEventListener("abort", abortSessionSse, {
      once: true
    });
    const entry = { ready, abortController };
    this.knownSessions.add(sessionId);
    this.sessionSse.set(sessionId, entry);
    this.openSse({
      [HEADER_CONNECTION_ID]: connectionId,
      [HEADER_SESSION_ID]: sessionId
    }, abortController.signal, {
      onOpen: () => {
        settleReady(resolveReady);
      },
      onError: (error) => {
        settleReady(() => {
          rejectReady(error);
        });
      },
      onClose: () => {
        this.abortController.signal.removeEventListener("abort", abortSessionSse);
        if (this.sessionSse.get(sessionId) === entry) {
          this.sessionSse.delete(sessionId);
        }
        settleReady(() => {
          rejectReady(new Error("ACP session SSE stream closed before opening"));
        });
      }
    });
    return ready;
  }
  async openSse(headers, signal, lifecycle = {}) {
    const streamSessionId = headers[HEADER_SESSION_ID];
    try {
      const response = await this.fetchRequest({
        method: "GET",
        headers: {
          Accept: EVENT_STREAM_MIME_TYPE,
          ...headers
        },
        signal
      });
      if (!response.ok) {
        throw await httpError("ACP SSE connection failed", response, this.maxMessageBytes);
      }
      if (!response.body) {
        throw new Error("ACP SSE response missing body");
      }
      lifecycle.onOpen?.();
      for await (const message of parseSseStream(response.body, this.maxMessageBytes)) {
        if (this.isClosed || signal.aborted) {
          return;
        }
        if (this.isReadableCancelled) {
          continue;
        }
        const sessionId = sessionIdFromResponseResult(message);
        if (sessionId) {
          this.openSessionSse(sessionId).catch(() => {});
        }
        this.trackServerRequestRoute(message, headers[HEADER_SESSION_ID]);
        this.trackInboundResponse(message);
        this.enqueue(message);
      }
      if (!signal.aborted) {
        this.handleSseEof(streamSessionId);
      }
    } catch (error) {
      if (this.isClosed || signal.aborted) {
        return;
      }
      lifecycle.onError?.(error);
      if (streamSessionId && isSessionConflict(error)) {
        this.failSession(streamSessionId, error);
      } else {
        this.errorReadable(error);
      }
    } finally {
      lifecycle.onClose?.();
    }
  }
  handleSseEof(streamSessionId) {
    if (this.isClosed || this.abortController.signal.aborted) {
      return;
    }
    if (!streamSessionId) {
      this.errorReadable(new Error("ACP connection SSE stream closed"));
      return;
    }
    this.knownSessions.delete(streamSessionId);
    this.rejectPendingSessionRequests(streamSessionId, new Error("ACP session SSE stream closed"));
  }
  trackServerRequestRoute(message, streamSessionId) {
    if (!streamSessionId || !("method" in message) || !("id" in message)) {
      return;
    }
    const key = messageIdKey(message.id);
    if (key) {
      this.pendingResponseSessions.set(key, streamSessionId);
    }
  }
  trackInboundResponse(message) {
    if (!isResponseMessage(message)) {
      return;
    }
    const key = messageIdKey(message.id);
    if (key) {
      this.pendingSessionRequests.delete(key);
    }
  }
  failSession(sessionId, error) {
    this.sessionErrors.set(sessionId, error);
    this.knownSessions.delete(sessionId);
    const stream = this.sessionSse.get(sessionId);
    if (stream) {
      this.sessionSse.delete(sessionId);
      stream.abortController.abort();
    }
    this.rejectPendingSessionRequests(sessionId, error);
  }
  rejectPendingSessionRequests(sessionId, error) {
    for (const [key, pending] of this.pendingSessionRequests) {
      if (pending.sessionId === sessionId) {
        this.pendingSessionRequests.delete(key);
        this.enqueueRequestError(pending.id, error);
      }
    }
  }
  dropSessionMessage(queued, error) {
    if (queued.kind === "notification") {
      return;
    }
    if (queued.kind === "request") {
      this.enqueueRequestError(queued.id, error);
      return;
    }
    const key = messageIdKey(queued.id);
    if (key) {
      this.pendingResponseSessions.delete(key);
    }
  }
  enqueueRequestError(id, error) {
    this.enqueue({
      jsonrpc: "2.0",
      id,
      error: {
        code: -32603,
        message: error.message,
        ...error instanceof HttpResponseError ? { data: { status: error.status, body: parseErrorBody(error.body) } } : {}
      }
    });
  }
  async fetchRequest(init) {
    const response = await this.fetchImpl(this.serverUrl, {
      ...init,
      credentials: this.cookiePolicy,
      headers: this.createRequestHeaders(init.headers)
    });
    if (this.cookiePolicy === "include") {
      this.cookieStore.store(response.headers);
    }
    return response;
  }
  createRequestHeaders(headers) {
    const requestHeaders = new Headers(this.headers);
    const transportHeaders = new Headers(headers);
    transportHeaders.forEach((value, key) => {
      requestHeaders.set(key, value);
    });
    if (this.cookiePolicy === "include") {
      this.cookieStore.apply(requestHeaders);
    }
    return requestHeaders;
  }
  async closeAfterDraining() {
    this.drainController.abort();
    this.abortRequestPosts();
    let timer;
    const timedOut = new Promise((resolve) => {
      timer = setTimeout(() => resolve(false), CLOSE_TIMEOUT_MS);
    });
    try {
      while (this.writeLanes.size > 0) {
        const sent = Promise.all(this.writeLanes.values()).then(() => true);
        if (!await Promise.race([sent, timedOut])) {
          this.errorReadable(new Error(`ACP HTTP stream did not send its queued messages within ${CLOSE_TIMEOUT_MS} ms of closing`));
          this.hasDiscardedMessages = true;
          break;
        }
      }
    } finally {
      clearTimeout(timer);
    }
    await this.close();
    if (this.failure && this.hasDiscardedMessages) {
      throw this.failure.error;
    }
  }
  abortRequestPosts() {
    for (const requestPostAbort of this.requestPostAborts) {
      requestPostAbort.abort();
    }
  }
  close() {
    if (this.closing) {
      return this.closing.catch(() => {
        return;
      });
    }
    this.stop();
    this.closing = this.deleteConnection().finally(() => {
      this.clearOwnedCookieStore();
      this.closeReadable();
    });
    return this.closing;
  }
  stop() {
    this.isClosed = true;
    this.abortController.abort();
    this.abortRequestPosts();
  }
  async deleteConnection(connectionId = this.connectionId) {
    if (!connectionId) {
      return;
    }
    const timeout = new AbortController;
    const timer = setTimeout(() => timeout.abort(), CLOSE_TIMEOUT_MS);
    try {
      const response = await this.fetchRequest({
        method: "DELETE",
        headers: {
          [HEADER_CONNECTION_ID]: connectionId
        },
        signal: timeout.signal
      });
      if (!response.ok) {
        throw await httpError("ACP DELETE failed", response, this.maxMessageBytes);
      }
      response.body?.cancel().catch(() => {});
    } catch (error) {
      if (timeout.signal.aborted) {
        throw new Error(`ACP DELETE did not finish within ${CLOSE_TIMEOUT_MS} ms`, { cause: error });
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }
  clearOwnedCookieStore() {
    if (this.ownsCookieStore) {
      this.cookieStore.clear();
    }
  }
  enqueue(message) {
    if (this.isReadableCancelled) {
      return;
    }
    try {
      this.readableController?.enqueue(message);
    } catch (error) {
      this.errorReadable(error);
    }
  }
  errorReadable(error, connectionId = this.connectionId) {
    if (this.isClosed) {
      return;
    }
    this.failure = { error };
    this.stop();
    this.closing = this.deleteConnection(connectionId).catch(() => {
      return;
    }).finally(() => {
      this.clearOwnedCookieStore();
    });
    try {
      if (this.readableController) {
        this.readableFailure.fail(this.readableController, error);
      }
    } catch {}
  }
  closeReadable() {
    try {
      this.readableController?.close();
    } catch {}
  }
}
function resolveFetch(fetchImpl) {
  if (fetchImpl) {
    return fetchImpl;
  }
  if (typeof globalThis.fetch === "function") {
    return (input, init) => globalThis.fetch(input, init);
  }
  throw new Error("createHttpStream requires globalThis.fetch or options.fetch");
}
async function readResponseText(response, maxMessageBytes, { truncate = false } = {}) {
  if (!response.body) {
    return "";
  }
  const buffer = new MessageBuffer(maxMessageBytes);
  const reader = response.body.getReader();
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        return new TextDecoder().decode(buffer.take());
      }
      if (truncate && value.byteLength >= maxMessageBytes - buffer.byteLength) {
        buffer.append(value.subarray(0, maxMessageBytes - buffer.byteLength));
        reader.cancel().catch(() => {});
        return new TextDecoder().decode(buffer.take(), { stream: true });
      }
      buffer.append(value);
    }
  } catch (error) {
    reader.cancel(error).catch(() => {});
    throw error;
  } finally {
    buffer.clear();
    reader.releaseLock();
  }
}
function isSessionConflict(error) {
  return error instanceof HttpResponseError && error.status === 409;
}
function isOutgoingRequest(message) {
  return "method" in message && "id" in message;
}
function toQueuedMessage(message, body, sessionId) {
  if (isOutgoingRequest(message)) {
    const { method, id } = message;
    return { kind: "request", method, id, body, sessionId };
  }
  if ("method" in message) {
    return { kind: "notification", method: message.method, body, sessionId };
  }
  return { kind: "response", id: message.id, body, sessionId };
}
function parseErrorBody(body) {
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}

class HttpResponseError extends Error {
  status;
  body;
  constructor(message, status, body) {
    super(message);
    this.status = status;
    this.body = body;
  }
}
async function httpError(prefix, response, maxMessageBytes, options = {}) {
  let text = "";
  try {
    text = await readResponseText(response, maxMessageBytes, options);
  } catch (error) {
    if (error instanceof MessageTooLargeError) {
      throw error;
    }
  }
  if (text) {
    return new HttpResponseError(`${prefix}: ${response.status} ${response.statusText}: ${text}`, response.status, text);
  }
  return new HttpResponseError(`${prefix}: ${response.status} ${response.statusText}`, response.status, text);
}

// node_modules/@agentclientprotocol/sdk/dist/transports/ws-utils.js
function onWebSocket(socket, type, listener) {
  if (socket.on) {
    const eventListener = (...args) => {
      listener(...normalizeEventEmitterMessageArgs(type, args));
    };
    socket.on(type, eventListener);
    return () => {
      if (socket.off) {
        socket.off(type, eventListener);
        return;
      }
      socket.removeListener?.(type, eventListener);
    };
  }
  if (socket.addEventListener) {
    const eventListener = (event) => listener(event);
    socket.addEventListener(type, eventListener);
    return () => {
      socket.removeEventListener?.(type, eventListener);
    };
  }
  throw new Error("WebSocket object does not support event listeners");
}
function webSocketMessageToString(args) {
  const data = extractMessageData(args);
  if (typeof data === "string") {
    return data;
  }
  return;
}
function normalizeEventEmitterMessageArgs(type, args) {
  if (type !== "message" || typeof args[1] !== "boolean") {
    return args;
  }
  if (args[1]) {
    return [undefined];
  }
  return [decodeWebSocketTextData(args[0])];
}
function decodeWebSocketTextData(data) {
  if (typeof data === "string") {
    return data;
  }
  if (data instanceof ArrayBuffer) {
    return new TextDecoder().decode(data);
  }
  if (ArrayBuffer.isView(data)) {
    return new TextDecoder().decode(data);
  }
  if (isArrayBufferViewArray(data)) {
    return decodeArrayBufferViews(data);
  }
  return;
}
function extractMessageData(args) {
  const [first] = args;
  if (isMessageEventLike(first)) {
    return first.data;
  }
  return first;
}
function isMessageEventLike(value) {
  return typeof value === "object" && value !== null && "data" in value;
}
function isArrayBufferViewArray(value) {
  return Array.isArray(value) && value.every(ArrayBuffer.isView);
}
function decodeArrayBufferViews(views) {
  const totalLength = views.reduce((sum, view) => sum + view.byteLength, 0);
  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const view of views) {
    combined.set(new Uint8Array(view.buffer, view.byteOffset, view.byteLength), offset);
    offset += view.byteLength;
  }
  return new TextDecoder().decode(combined);
}

// node_modules/@agentclientprotocol/sdk/dist/transports/ws-stream.js
var SOCKET_OPEN = 1;
function createWebSocketStream(serverUrl, options = {}) {
  return new WebSocketStreamTransport(serverUrl, options).stream;
}

class WebSocketStreamTransport {
  stream;
  socket;
  cookieStore;
  ownsCookieStore;
  readableController;
  readableFailure = failureAfterQueued();
  isClosed = false;
  openPromise;
  resolveOpen;
  rejectOpen;
  detachListeners = [];
  sendQueue = Promise.resolve();
  constructor(serverUrl, options) {
    const WebSocketCtor = resolveWebSocket(options.WebSocket);
    const cookiePolicy = options.cookies ?? "include";
    this.cookieStore = options.cookieStore ?? new MemoryAcpCookieStore;
    this.ownsCookieStore = options.cookieStore === undefined;
    this.socket = new WebSocketCtor(serverUrl, options.protocols, {
      headers: createConstructorHeaders(options.headers, cookiePolicy, this.cookieStore)
    });
    this.openPromise = new Promise((resolve, reject) => {
      this.resolveOpen = resolve;
      this.rejectOpen = reject;
    });
    this.openPromise.catch(() => {
      return;
    });
    this.detachListeners.push(onWebSocket(this.socket, "open", () => {
      this.resolveOpen?.();
      this.resolveOpen = undefined;
      this.rejectOpen = undefined;
      this.openPromise = undefined;
    }));
    this.detachListeners.push(onWebSocket(this.socket, "message", (...args) => {
      this.handleSocketMessage(args);
    }));
    this.detachListeners.push(onWebSocket(this.socket, "close", () => {
      this.closeReadable();
    }));
    this.detachListeners.push(onWebSocket(this.socket, "error", (error) => {
      this.errorReadable(error);
    }));
    if (cookiePolicy === "include") {
      this.detachListeners.push(onWebSocket(this.socket, "upgrade", (message) => {
        const headers = upgradeHeaders(message);
        if (headers) {
          this.cookieStore.store(headers);
        }
      }));
    }
    this.stream = {
      readable: new ReadableStream({
        start: (controller) => {
          this.readableController = controller;
        },
        pull: (controller) => {
          this.readableFailure.pull(controller);
        },
        cancel: () => {
          this.close();
        }
      }),
      writable: new WritableStream({
        write: (message) => this.queueMessage(message),
        close: () => {
          this.close();
        },
        abort: () => {
          this.close();
        }
      })
    };
  }
  queueMessage(message) {
    const send = this.sendQueue.then(() => this.sendMessage(message));
    this.sendQueue = send.catch(() => {});
    return send;
  }
  async sendMessage(message) {
    if (this.isClosed) {
      throw new Error("ACP WebSocket stream is closed");
    }
    await this.waitForOpen();
    if (this.isClosed) {
      throw new Error("ACP WebSocket stream is closed");
    }
    this.socket.send(JSON.stringify(message));
  }
  async waitForOpen() {
    if (this.socket.readyState === undefined || this.socket.readyState === SOCKET_OPEN) {
      return;
    }
    await this.openPromise;
  }
  handleSocketMessage(args) {
    if (this.isClosed) {
      return;
    }
    const text = webSocketMessageToString(args);
    if (text === undefined) {
      return;
    }
    let value;
    try {
      value = JSON.parse(text);
    } catch {
      this.sendProtocolError(RequestError.parseError());
      return;
    }
    if (Array.isArray(value)) {
      this.sendProtocolError(RequestError.invalidRequest(undefined, "JSON-RPC batches are not supported"));
      return;
    }
    if (!isRecord(value)) {
      this.sendProtocolError(RequestError.invalidRequest(value));
      return;
    }
    this.readableController?.enqueue(value);
  }
  sendProtocolError(error) {
    this.queueMessage(protocolErrorResponse(error)).catch((sendError) => {
      this.errorReadable(sendError);
    });
  }
  close() {
    this.closeSocket();
    this.closeReadable();
  }
  closeSocket() {
    try {
      this.socket.close();
    } catch (error) {
      console.warn("Failed to close ACP WebSocket:", error);
    }
  }
  clearOwnedCookieStore() {
    if (this.ownsCookieStore) {
      this.cookieStore.clear();
    }
  }
  closeReadable() {
    if (this.isClosed) {
      return;
    }
    this.isClosed = true;
    this.clearOwnedCookieStore();
    for (const detach of this.detachListeners.splice(0)) {
      detach();
    }
    this.rejectOpen?.(new Error("ACP WebSocket stream closed before open"));
    this.rejectOpen = undefined;
    this.resolveOpen = undefined;
    this.openPromise = undefined;
    try {
      this.readableController?.close();
    } catch {}
  }
  errorReadable(error) {
    if (this.isClosed) {
      return;
    }
    this.isClosed = true;
    this.clearOwnedCookieStore();
    for (const detach of this.detachListeners.splice(0)) {
      detach();
    }
    this.rejectOpen?.(error);
    this.rejectOpen = undefined;
    this.resolveOpen = undefined;
    this.openPromise = undefined;
    if (this.readableController) {
      this.readableFailure.fail(this.readableController, error);
    }
  }
}
function createConstructorHeaders(headers, cookiePolicy, cookieStore) {
  const result = headers ? { ...headers } : {};
  if (cookiePolicy === "include") {
    const requestHeaders = new Headers(headers);
    cookieStore.apply(requestHeaders);
    const cookieHeader = requestHeaders.get("Cookie");
    if (cookieHeader) {
      result[findHeaderName(result, "Cookie") ?? "Cookie"] = cookieHeader;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}
function findHeaderName(headers, name) {
  return Object.keys(headers).find((candidate) => candidate.toLowerCase() === name.toLowerCase());
}
function upgradeHeaders(message) {
  if (message instanceof Headers) {
    return message;
  }
  if (!isRecord(message) || !("headers" in message)) {
    return;
  }
  return headersFromRecord(message.headers);
}
function headersFromRecord(value) {
  if (value instanceof Headers) {
    return value;
  }
  if (!isRecord(value)) {
    return;
  }
  const headers = new Headers;
  for (const [name, headerValue] of Object.entries(value)) {
    if (Array.isArray(headerValue)) {
      for (const item of headerValue) {
        headers.append(name, String(item));
      }
      continue;
    }
    if (headerValue !== undefined) {
      headers.set(name, String(headerValue));
    }
  }
  return headers;
}
function resolveWebSocket(WebSocketCtor) {
  if (WebSocketCtor) {
    return WebSocketCtor;
  }
  if (typeof globalThis.WebSocket === "function") {
    return globalThis.WebSocket;
  }
  throw new Error("createWebSocketStream requires globalThis.WebSocket or options.WebSocket");
}

// node_modules/ws/wrapper.mjs
var import_stream4 = __toESM(require_stream(), 1);
var import_extension = __toESM(require_extension(), 1);
var import_permessage_deflate = __toESM(require_permessage_deflate(), 1);
var import_receiver = __toESM(require_receiver(), 1);
var import_sender = __toESM(require_sender(), 1);
var import_subprotocol = __toESM(require_subprotocol(), 1);
var import_websocket = __toESM(require_websocket(), 1);
var import_websocket_server = __toESM(require_websocket_server(), 1);

// src/shared/targets.ts
import { accessSync, existsSync, readFileSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";

// node_modules/acpx/dist/agent-registry-a37d3da6.js
var ACP_ADAPTER_PACKAGE_RANGES = {
  pi: "^0.0.36",
  codex: "^2.16.0",
  claude: "^0.100.0",
  mux: "^0.32.5"
};
var AGENT_DEFINITIONS = {
  pi: {
    name: "Pi",
    argv: [
      "npx",
      `--package=pi-acp@${ACP_ADAPTER_PACKAGE_RANGES.pi}`,
      "--",
      "pi-acp"
    ],
    installedArgv: ["pi-acp"],
    requiredCommands: ["pi"],
    package: {
      packageName: "pi-acp",
      packageRange: ACP_ADAPTER_PACKAGE_RANGES.pi,
      preferredBinName: "pi-acp"
    }
  },
  openclaw: {
    name: "OpenClaw",
    argv: ["openclaw", "acp"]
  },
  codex: {
    name: "Codex",
    argv: [
      "npx",
      "-y",
      `--package=@agentclientprotocol/codex-acp@${ACP_ADAPTER_PACKAGE_RANGES.codex}`,
      "--",
      "codex-acp"
    ],
    installedArgv: ["codex-acp"],
    package: {
      packageName: "@agentclientprotocol/codex-acp",
      packageRange: ACP_ADAPTER_PACKAGE_RANGES.codex,
      preferredBinName: "codex-acp",
      legacyFallbackCommands: [
        `npx -y @agentclientprotocol/codex-acp@${ACP_ADAPTER_PACKAGE_RANGES.codex}`,
        "npx -y @agentclientprotocol/codex-acp@^2.14.1",
        "npx -y --package=@agentclientprotocol/codex-acp@^2.14.1 -- codex-acp"
      ]
    },
    packageExecFallback: true
  },
  claude: {
    name: "Claude Code",
    argv: [
      "npx",
      "-y",
      `--package=@agentclientprotocol/claude-agent-acp@${ACP_ADAPTER_PACKAGE_RANGES.claude}`,
      "--",
      "claude-agent-acp"
    ],
    installedArgv: ["claude-agent-acp"],
    package: {
      packageName: "@agentclientprotocol/claude-agent-acp",
      packageRange: ACP_ADAPTER_PACKAGE_RANGES.claude,
      preferredBinName: "claude-agent-acp",
      legacyFallbackCommands: [`npx -y @agentclientprotocol/claude-agent-acp@${ACP_ADAPTER_PACKAGE_RANGES.claude}`, `npm exec @agentclientprotocol/claude-agent-acp@${ACP_ADAPTER_PACKAGE_RANGES.claude}`]
    },
    packageExecFallback: true
  },
  gemini: {
    name: "Gemini CLI",
    argv: ["gemini", "--acp"]
  },
  cursor: {
    name: "Cursor",
    argv: ["cursor-agent", "acp"]
  },
  copilot: {
    name: "GitHub Copilot",
    argv: [
      "copilot",
      "--acp",
      "--stdio"
    ]
  },
  ante: {
    name: "Ante",
    argv: ["ante", "acp"],
    requiredCommands: ["ante-acp"]
  },
  antigravity: {
    name: "Google Antigravity",
    argv: process.platform === "win32" ? ["agy_acp_server.exe"] : ["agy_acp_server.par", ...process.platform === "linux" ? ["--uid="] : []]
  },
  "deepseek-harness": {
    name: "DeepSeek Harness",
    argv: [
      "dsh",
      "--profile",
      "acp"
    ]
  },
  devin: {
    name: "Devin",
    argv: ["devin", "acp"]
  },
  droid: {
    name: "Factory Droid",
    argv: [
      "droid",
      "exec",
      "--output-format",
      "acp"
    ]
  },
  "fast-agent": {
    name: "Fast Agent",
    argv: [
      "uvx",
      "fast-agent-mcp",
      "acp"
    ]
  },
  fx: {
    name: "fx",
    argv: ["fx", "acp"]
  },
  goose: {
    name: "Goose",
    argv: ["goose", "acp"]
  },
  "grok-build": {
    name: "Grok Build",
    argv: [
      "grok",
      "agent",
      "stdio"
    ]
  },
  iflow: {
    name: "iFlow",
    argv: ["iflow", "--experimental-acp"]
  },
  junie: {
    name: "Junie",
    argv: ["junie", "--acp=true"]
  },
  kilocode: {
    name: "Kilo Code",
    argv: [
      "npx",
      "-y",
      "--package=@kilocode/cli",
      "--",
      "kilo",
      "acp"
    ],
    installedArgv: ["kilo", "acp"]
  },
  kimi: {
    name: "Kimi Code",
    argv: ["kimi", "acp"]
  },
  kiro: {
    name: "Kiro",
    argv: ["kiro-cli-chat", "acp"]
  },
  mcode: {
    name: "MCode",
    argv: ["mcode", "acp"]
  },
  mux: {
    name: "Mux",
    argv: [
      "npx",
      "-y",
      `--package=mux@${ACP_ADAPTER_PACKAGE_RANGES.mux}`,
      "--",
      "mux",
      "acp"
    ]
  },
  octomind: {
    name: "Octomind",
    argv: [
      "octomind",
      "acp",
      "developer:general"
    ]
  },
  opencode: {
    name: "OpenCode",
    argv: [
      "npx",
      "-y",
      "--package=opencode-ai",
      "--",
      "opencode",
      "acp"
    ],
    installedArgv: ["opencode", "acp"],
    preferInstalled: true
  },
  pool: {
    name: "Poolside",
    argv: ["pool", "acp"]
  },
  qoder: {
    name: "Qoder",
    argv: ["qodercli", "--acp"]
  },
  qwen: {
    name: "Qwen Code",
    argv: ["qwen", "--acp"]
  },
  trae: {
    name: "Trae",
    argv: [
      "traecli",
      "acp",
      "serve"
    ]
  },
  vibe: {
    name: "Mistral Vibe",
    argv: ["vibe-acp"]
  },
  zeroclaw: {
    name: "ZeroClaw",
    argv: ["zeroclaw", "acp"]
  }
};
var AGENT_ARGV_REGISTRY = Object.fromEntries(Object.entries(AGENT_DEFINITIONS).map(([id, definition]) => [id, [...definition.argv]]));
var AGENT_REGISTRY = Object.fromEntries(Object.entries(AGENT_DEFINITIONS).map(([id, definition]) => [id, definition.argv.join(" ")]));
var BUILT_IN_AGENT_PACKAGES = Object.fromEntries(Object.entries(AGENT_DEFINITIONS).flatMap(([id, definition]) => definition.packageExecFallback && definition.package ? [[id, {
  ...definition.package,
  fallbackCommand: definition.argv.join(" ")
}]] : []));
// src/shared/targets.ts
function expandHome(inputPath, homeDir = os.homedir()) {
  if (inputPath === "~")
    return homeDir;
  if (inputPath.startsWith("~/") || inputPath.startsWith("~\\")) {
    return path.join(homeDir, inputPath.slice(2));
  }
  return inputPath;
}
function defaultTargetsFilePath(homeDir = os.homedir()) {
  return path.join(homeDir, ".config", "openchamber-acpx", "targets.json");
}
function readJsonObject(filePath) {
  if (!existsSync(filePath))
    return null;
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
function normalizeTargetsFile(raw) {
  const out = new Map;
  if (!raw)
    return out;
  const parsed = raw;
  if (!parsed.targets)
    return out;
  if (Array.isArray(parsed.targets)) {
    for (const entry of parsed.targets) {
      if (entry && typeof entry === "object" && typeof entry.id === "string" && entry.id.trim()) {
        out.set(entry.id.trim(), entry);
      }
    }
    return out;
  }
  for (const [id, entry] of Object.entries(parsed.targets)) {
    if (entry && typeof entry === "object" && id.trim()) {
      out.set(id.trim(), { ...entry, id: id.trim() });
    }
  }
  return out;
}
function readTargetEntry(targetId, targetsFilePath = defaultTargetsFilePath()) {
  const map = normalizeTargetsFile(readJsonObject(targetsFilePath));
  return map.get(targetId);
}

// src/bridge/cookie-store.ts
import { chmodSync, existsSync as existsSync2, mkdirSync, readFileSync as readFileSync2, renameSync, writeFileSync } from "node:fs";
import path2 from "node:path";
class FileAcpCookieStore {
  memory = new MemoryAcpCookieStore;
  filePath;
  constructor(filePath) {
    this.filePath = filePath;
    this.loadFromDisk();
  }
  store(headers) {
    this.memory.store(headers);
    this.saveToDisk();
  }
  apply(headers) {
    this.memory.apply(headers);
  }
  clear() {
    this.memory.clear();
    this.saveToDisk();
  }
  loadFromDisk() {
    if (!this.filePath || !existsSync2(this.filePath))
      return;
    try {
      const parsed = JSON.parse(readFileSync2(this.filePath, "utf8"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
        return;
      const synthetic = new Headers;
      for (const [name, value] of Object.entries(parsed)) {
        if (typeof value === "string" && name.trim().length > 0 && !/[\r\n;=]/.test(name)) {
          synthetic.append("Set-Cookie", `${name}=${value}`);
        }
      }
      this.memory.store(synthetic);
    } catch {}
  }
  saveToDisk() {
    if (!this.filePath)
      return;
    const probe = new Headers;
    this.memory.apply(probe);
    const cookieHeader = probe.get("Cookie");
    const serialized = {};
    if (cookieHeader) {
      for (const part of cookieHeader.split(";")) {
        const eq = part.indexOf("=");
        if (eq <= 0)
          continue;
        const name = part.slice(0, eq).trim();
        const value = part.slice(eq + 1).trim();
        if (name)
          serialized[name] = value;
      }
    }
    const dir = path2.dirname(this.filePath);
    mkdirSync(dir, { recursive: true, mode: 448 });
    const tmpPath = `${this.filePath}.${process.pid}.tmp`;
    writeFileSync(tmpPath, `${JSON.stringify(serialized, null, 2)}
`, { mode: 384 });
    try {
      chmodSync(tmpPath, 384);
    } catch {}
    renameSync(tmpPath, this.filePath);
  }
}

// src/bridge/main.ts
function parseBridgeArgs(argv) {
  let transport;
  let url;
  let targetId;
  let cookieJar;
  let targetsFile;
  for (let i = 0;i < argv.length; i++) {
    const flag = argv[i];
    const next = argv[i + 1];
    switch (flag) {
      case "--transport":
        transport = next;
        i++;
        break;
      case "--url":
        url = next;
        i++;
        break;
      case "--target":
        targetId = next;
        i++;
        break;
      case "--cookie-jar":
        cookieJar = next;
        i++;
        break;
      case "--targets-file":
        targetsFile = next;
        i++;
        break;
      default:
        break;
    }
  }
  if (transport !== "ws" && transport !== "http") {
    throw new Error(`Invalid or missing --transport (expected "ws" or "http", got ${String(transport)})`);
  }
  if (!url) {
    throw new Error("Missing required --url argument");
  }
  const parsedUrl = new URL(url);
  if (transport === "ws" && parsedUrl.protocol !== "ws:" && parsedUrl.protocol !== "wss:") {
    throw new Error(`WebSocket bridge requires ws:// or wss:// URL, got ${url}`);
  }
  if (transport === "http" && parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error(`HTTP bridge requires http:// or https:// URL, got ${url}`);
  }
  return { transport, url, targetId, cookieJar, targetsFile };
}
function resolveBridgeHeaders(entry, env = process.env) {
  const headers = {};
  if (entry?.headers) {
    for (const [k, v] of Object.entries(entry.headers)) {
      if (typeof v === "string" && v.length > 0)
        headers[k] = v;
    }
  }
  let secretValue;
  if (entry?.authEnv) {
    const raw = env[entry.authEnv]?.trim();
    if (!raw) {
      throw new Error(`Required auth environment variable "${entry.authEnv}" is not set`);
    }
    secretValue = raw;
  } else if (entry?.tokenFile) {
    const resolved = expandHome(entry.tokenFile);
    const raw = readFileSync3(resolved, "utf8").trim();
    if (!raw) {
      throw new Error(`Token file "${entry.tokenFile}" is empty`);
    }
    secretValue = raw;
  }
  if (secretValue) {
    const scheme = entry?.authScheme ?? "bearer";
    if (scheme === "raw" || /^(Bearer|Basic)\s+/i.test(secretValue)) {
      headers.Authorization = secretValue;
    } else {
      headers.Authorization = `Bearer ${secretValue}`;
    }
  }
  return headers;
}
function openRemoteAcpStream(args, headers, cookieStore) {
  if (args.transport === "ws") {
    return createWebSocketStream(args.url, {
      WebSocket: import_websocket.default,
      headers,
      cookieStore
    });
  }
  return createHttpStream(args.url, {
    headers,
    cookieStore
  });
}
async function runBridge(argv = process.argv.slice(2)) {
  const args = parseBridgeArgs(argv);
  const targetsPath = args.targetsFile ?? defaultTargetsFilePath();
  const entry = args.targetId ? readTargetEntry(args.targetId, targetsPath) : undefined;
  const headers = resolveBridgeHeaders(entry, process.env);
  const cookieStore = new FileAcpCookieStore(args.cookieJar);
  const stdioStream = ndJsonStream2(Writable.toWeb(process.stdout), Readable.toWeb(process.stdin));
  const remoteStream = openRemoteAcpStream(args, headers, cookieStore);
  const controller = new AbortController;
  const forward = stdioStream.readable.pipeTo(remoteStream.writable, { signal: controller.signal });
  const backward = remoteStream.readable.pipeTo(stdioStream.writable, { signal: controller.signal });
  try {
    await Promise.race([forward, backward]);
  } finally {
    controller.abort();
    await Promise.allSettled([forward, backward]);
  }
}
var isEntrypoint = typeof process.argv[1] === "string" && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntrypoint) {
  runBridge().catch((err) => {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`[acp-stdio-bridge] ${message}
`);
    process.exit(1);
  });
}
export {
  openRemoteAcpStream,
  parseBridgeArgs,
  resolveBridgeHeaders,
  runBridge
};
