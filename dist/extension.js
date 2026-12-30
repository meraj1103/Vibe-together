"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// node_modules/ws/lib/constants.js
var require_constants = __commonJS({
  "node_modules/ws/lib/constants.js"(exports2, module2) {
    "use strict";
    var BINARY_TYPES = ["nodebuffer", "arraybuffer", "fragments"];
    var hasBlob = typeof Blob !== "undefined";
    if (hasBlob) BINARY_TYPES.push("blob");
    module2.exports = {
      BINARY_TYPES,
      CLOSE_TIMEOUT: 3e4,
      EMPTY_BUFFER: Buffer.alloc(0),
      GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
      hasBlob,
      kForOnEventAttribute: Symbol("kIsForOnEventAttribute"),
      kListener: Symbol("kListener"),
      kStatusCode: Symbol("status-code"),
      kWebSocket: Symbol("websocket"),
      NOOP: () => {
      }
    };
  }
});

// node_modules/ws/lib/buffer-util.js
var require_buffer_util = __commonJS({
  "node_modules/ws/lib/buffer-util.js"(exports2, module2) {
    "use strict";
    var { websocketMask, websocketUnmask } = require("http");
    var {
      types: { isAnyArrayBuffer }
    } = require("util");
    var { EMPTY_BUFFER } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    function concat(list, totalLength) {
      if (list.length === 0) return EMPTY_BUFFER;
      if (list.length === 1) return list[0];
      const target = Buffer.allocUnsafe(totalLength);
      let offset = 0;
      for (let i = 0; i < list.length; i++) {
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
      for (let i = 0; i < length; i++) {
        output[offset + i] = source[i] ^ mask[i & 3];
      }
    }
    function _unmask(buffer, mask) {
      for (let i = 0; i < buffer.length; i++) {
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
      if (Buffer.isBuffer(data)) return data;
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
    module2.exports = {
      concat,
      mask: _mask,
      toArrayBuffer,
      toBuffer,
      unmask: _unmask
    };
    if (websocketMask) {
      module2.exports.mask = function(source, mask, output, offset, length) {
        if (length < 24) _mask(source, mask, output, offset, length);
        else websocketMask(source, mask, output, offset, length);
      };
      module2.exports.unmask = function(buffer, mask) {
        if (buffer.length < 24) _unmask(buffer, mask);
        else websocketUnmask(buffer, mask);
      };
    } else if (!process.env.WS_NO_BUFFER_UTIL) {
      try {
        const bufferUtil = require("bufferutil");
        module2.exports.mask = function(source, mask, output, offset, length) {
          if (length < 48) _mask(source, mask, output, offset, length);
          else bufferUtil.mask(source, mask, output, offset, length);
        };
        module2.exports.unmask = function(buffer, mask) {
          if (buffer.length < 32) _unmask(buffer, mask);
          else bufferUtil.unmask(buffer, mask);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/limiter.js
var require_limiter = __commonJS({
  "node_modules/ws/lib/limiter.js"(exports2, module2) {
    "use strict";
    var kDone = Symbol("kDone");
    var kRun = Symbol("kRun");
    var Limiter = class {
      /**
       * Creates a new `Limiter`.
       *
       * @param {Number} [concurrency=Infinity] The maximum number of jobs allowed
       *     to run concurrently
       */
      constructor(concurrency) {
        this[kDone] = () => {
          this.pending--;
          this[kRun]();
        };
        this.concurrency = concurrency || Infinity;
        this.jobs = [];
        this.pending = 0;
      }
      /**
       * Adds a job to the queue.
       *
       * @param {Function} job The job to run
       * @public
       */
      add(job) {
        this.jobs.push(job);
        this[kRun]();
      }
      /**
       * Removes a job from the queue and runs it if possible.
       *
       * @private
       */
      [kRun]() {
        if (this.pending === this.concurrency) return;
        if (this.jobs.length) {
          const job = this.jobs.shift();
          this.pending++;
          job(this[kDone]);
        }
      }
    };
    module2.exports = Limiter;
  }
});

// node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = __commonJS({
  "node_modules/ws/lib/permessage-deflate.js"(exports2, module2) {
    "use strict";
    var zlib = require("zlib");
    var bufferUtil = require_buffer_util();
    var Limiter = require_limiter();
    var { kStatusCode } = require_constants();
    var FastBuffer = Buffer[Symbol.species];
    var TRAILER = Buffer.from([0, 0, 255, 255]);
    var kPerMessageDeflate = Symbol("permessage-deflate");
    var kTotalLength = Symbol("total-length");
    var kCallback = Symbol("callback");
    var kBuffers = Symbol("buffers");
    var kError = Symbol("error");
    var windowBitsRegex = /^(?:[89]|1[0-5])$/;
    var zlibLimiter;
    var PerMessageDeflate2 = class {
      /**
       * Creates a PerMessageDeflate instance.
       *
       * @param {Object} [options] Configuration options
       * @param {(Boolean|Number)} [options.clientMaxWindowBits] Advertise support
       *     for, or request, a custom client window size
       * @param {Boolean} [options.clientNoContextTakeover=false] Advertise/
       *     acknowledge disabling of client context takeover
       * @param {Number} [options.concurrencyLimit=10] The number of concurrent
       *     calls to zlib
       * @param {Boolean} [options.isServer=false] Create the instance in either
       *     server or client mode
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {(Boolean|Number)} [options.serverMaxWindowBits] Request/confirm the
       *     use of a custom server window size
       * @param {Boolean} [options.serverNoContextTakeover=false] Request/accept
       *     disabling of server context takeover
       * @param {Number} [options.threshold=1024] Size (in bytes) below which
       *     messages should not be compressed if context takeover is disabled
       * @param {Object} [options.zlibDeflateOptions] Options to pass to zlib on
       *     deflate
       * @param {Object} [options.zlibInflateOptions] Options to pass to zlib on
       *     inflate
       */
      constructor(options) {
        this._options = options || {};
        this._threshold = this._options.threshold !== void 0 ? this._options.threshold : 1024;
        this._maxPayload = this._options.maxPayload | 0;
        this._isServer = !!this._options.isServer;
        this._deflate = null;
        this._inflate = null;
        this.params = null;
        if (!zlibLimiter) {
          const concurrency = this._options.concurrencyLimit !== void 0 ? this._options.concurrencyLimit : 10;
          zlibLimiter = new Limiter(concurrency);
        }
      }
      /**
       * @type {String}
       */
      static get extensionName() {
        return "permessage-deflate";
      }
      /**
       * Create an extension negotiation offer.
       *
       * @return {Object} Extension parameters
       * @public
       */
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
      /**
       * Accept an extension negotiation offer/response.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Object} Accepted configuration
       * @public
       */
      accept(configurations) {
        configurations = this.normalizeParams(configurations);
        this.params = this._isServer ? this.acceptAsServer(configurations) : this.acceptAsClient(configurations);
        return this.params;
      }
      /**
       * Releases all resources used by the extension.
       *
       * @public
       */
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
            callback(
              new Error(
                "The deflate stream was closed while data was being processed"
              )
            );
          }
        }
      }
      /**
       *  Accept an extension negotiation offer.
       *
       * @param {Array} offers The extension negotiation offers
       * @return {Object} Accepted configuration
       * @private
       */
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
      /**
       * Accept the extension negotiation response.
       *
       * @param {Array} response The extension negotiation response
       * @return {Object} Accepted configuration
       * @private
       */
      acceptAsClient(response) {
        const params = response[0];
        if (this._options.clientNoContextTakeover === false && params.client_no_context_takeover) {
          throw new Error('Unexpected parameter "client_no_context_takeover"');
        }
        if (!params.client_max_window_bits) {
          if (typeof this._options.clientMaxWindowBits === "number") {
            params.client_max_window_bits = this._options.clientMaxWindowBits;
          }
        } else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) {
          throw new Error(
            'Unexpected or invalid parameter "client_max_window_bits"'
          );
        }
        return params;
      }
      /**
       * Normalize parameters.
       *
       * @param {Array} configurations The extension negotiation offers/response
       * @return {Array} The offers/response with normalized parameters
       * @private
       */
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
                  throw new TypeError(
                    `Invalid value for parameter "${key}": ${value}`
                  );
                }
                value = +value;
              } else if (!this._isServer) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else if (key === "server_max_window_bits") {
              if (!windowBitsRegex.test(value)) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
              value = +value;
            } else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
              if (value !== true) {
                throw new TypeError(
                  `Invalid value for parameter "${key}": ${value}`
                );
              }
            } else {
              throw new Error(`Unknown parameter "${key}"`);
            }
            params[key] = value;
          });
        });
        return configurations;
      }
      /**
       * Decompress data. Concurrency limited.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      decompress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._decompress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Compress data. Concurrency limited.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @public
       */
      compress(data, fin, callback) {
        zlibLimiter.add((done) => {
          this._compress(data, fin, (err, result) => {
            done();
            callback(err, result);
          });
        });
      }
      /**
       * Decompress data.
       *
       * @param {Buffer} data Compressed data
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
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
        if (fin) this._inflate.write(TRAILER);
        this._inflate.flush(() => {
          const err = this._inflate[kError];
          if (err) {
            this._inflate.close();
            this._inflate = null;
            callback(err);
            return;
          }
          const data2 = bufferUtil.concat(
            this._inflate[kBuffers],
            this._inflate[kTotalLength]
          );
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
          callback(null, data2);
        });
      }
      /**
       * Compress data.
       *
       * @param {(Buffer|String)} data Data to compress
       * @param {Boolean} fin Specifies whether or not this is the last fragment
       * @param {Function} callback Callback
       * @private
       */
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
          let data2 = bufferUtil.concat(
            this._deflate[kBuffers],
            this._deflate[kTotalLength]
          );
          if (fin) {
            data2 = new FastBuffer(data2.buffer, data2.byteOffset, data2.length - 4);
          }
          this._deflate[kCallback] = null;
          this._deflate[kTotalLength] = 0;
          this._deflate[kBuffers] = [];
          if (fin && this.params[`${endpoint}_no_context_takeover`]) {
            this._deflate.reset();
          }
          callback(null, data2);
        });
      }
    };
    module2.exports = PerMessageDeflate2;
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
      this[kError] = new RangeError("Max payload size exceeded");
      this[kError].code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
      this[kError][kStatusCode] = 1009;
      this.removeListener("data", inflateOnData);
      this.reset();
    }
    function inflateOnError(err) {
      this[kPerMessageDeflate]._inflate = null;
      if (this[kError]) {
        this[kCallback](this[kError]);
        return;
      }
      err[kStatusCode] = 1007;
      this[kCallback](err);
    }
  }
});

// node_modules/ws/lib/validation.js
var require_validation = __commonJS({
  "node_modules/ws/lib/validation.js"(exports2, module2) {
    "use strict";
    var { isUtf8 } = require("buffer");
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
      // 0 - 15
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
      // 16 - 31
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
      // 32 - 47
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
      // 48 - 63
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
      // 64 - 79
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
      // 80 - 95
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
      // 96 - 111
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
      // 112 - 127
    ];
    function isValidStatusCode(code) {
      return code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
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
          if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || // Overlong
          buf[i] === 237 && (buf[i + 1] & 224) === 160) {
            return false;
          }
          i += 3;
        } else if ((buf[i] & 248) === 240) {
          if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || // Overlong
          buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) {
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
    module2.exports = {
      isBlob,
      isValidStatusCode,
      isValidUTF8: _isValidUTF8,
      tokenChars
    };
    if (isUtf8) {
      module2.exports.isValidUTF8 = function(buf) {
        return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
      };
    } else if (!process.env.WS_NO_UTF_8_VALIDATE) {
      try {
        const isValidUTF8 = require("utf-8-validate");
        module2.exports.isValidUTF8 = function(buf) {
          return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
        };
      } catch (e) {
      }
    }
  }
});

// node_modules/ws/lib/receiver.js
var require_receiver = __commonJS({
  "node_modules/ws/lib/receiver.js"(exports2, module2) {
    "use strict";
    var { Writable } = require("stream");
    var PerMessageDeflate2 = require_permessage_deflate();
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
    var Receiver2 = class extends Writable {
      /**
       * Creates a Receiver instance.
       *
       * @param {Object} [options] Options object
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {String} [options.binaryType=nodebuffer] The type for binary data
       * @param {Object} [options.extensions] An object containing the negotiated
       *     extensions
       * @param {Boolean} [options.isServer=false] Specifies whether to operate in
       *     client or server mode
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message length
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       */
      constructor(options = {}) {
        super();
        this._allowSynchronousEvents = options.allowSynchronousEvents !== void 0 ? options.allowSynchronousEvents : true;
        this._binaryType = options.binaryType || BINARY_TYPES[0];
        this._extensions = options.extensions || {};
        this._isServer = !!options.isServer;
        this._maxBufferedChunks = options.maxBufferedChunks | 0;
        this._maxFragments = options.maxFragments | 0;
        this._maxPayload = options.maxPayload | 0;
        this._skipUTF8Validation = !!options.skipUTF8Validation;
        this[kWebSocket] = void 0;
        this._bufferedBytes = 0;
        this._buffers = [];
        this._compressed = false;
        this._payloadLength = 0;
        this._mask = void 0;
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
      /**
       * Implements `Writable.prototype._write()`.
       *
       * @param {Buffer} chunk The chunk of data to write
       * @param {String} encoding The character encoding of `chunk`
       * @param {Function} cb Callback
       * @private
       */
      _write(chunk, encoding, cb) {
        if (this._opcode === 8 && this._state == GET_INFO) return cb();
        if (this._maxBufferedChunks > 0 && this._buffers.length >= this._maxBufferedChunks) {
          cb(
            this.createError(
              RangeError,
              "Too many buffered chunks",
              false,
              1008,
              "WS_ERR_TOO_MANY_BUFFERED_PARTS"
            )
          );
          return;
        }
        this._bufferedBytes += chunk.length;
        this._buffers.push(chunk);
        this.startLoop(cb);
      }
      /**
       * Consumes `n` bytes from the buffered data.
       *
       * @param {Number} n The number of bytes to consume
       * @return {Buffer} The consumed bytes
       * @private
       */
      consume(n) {
        this._bufferedBytes -= n;
        if (n === this._buffers[0].length) return this._buffers.shift();
        if (n < this._buffers[0].length) {
          const buf = this._buffers[0];
          this._buffers[0] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + n,
            buf.length - n
          );
          return new FastBuffer(buf.buffer, buf.byteOffset, n);
        }
        const dst = Buffer.allocUnsafe(n);
        do {
          const buf = this._buffers[0];
          const offset = dst.length - n;
          if (n >= buf.length) {
            dst.set(this._buffers.shift(), offset);
          } else {
            dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset);
            this._buffers[0] = new FastBuffer(
              buf.buffer,
              buf.byteOffset + n,
              buf.length - n
            );
          }
          n -= buf.length;
        } while (n > 0);
        return dst;
      }
      /**
       * Starts the parsing loop.
       *
       * @param {Function} cb Callback
       * @private
       */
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
              this._loop = false;
              return;
          }
        } while (this._loop);
        if (!this._errored) cb();
      }
      /**
       * Reads the first two bytes of a frame.
       *
       * @param {Function} cb Callback
       * @private
       */
      getInfo(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        let buf = this._buffers[0];
        if (buf.length > 2) {
          this._bufferedBytes -= 2;
          this._buffers[0] = new FastBuffer(
            buf.buffer,
            buf.byteOffset + 2,
            buf.length - 2
          );
        } else {
          buf = this.consume(2);
        }
        if ((buf[0] & 48) !== 0) {
          const error = this.createError(
            RangeError,
            "RSV2 and RSV3 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_2_3"
          );
          cb(error);
          return;
        }
        const compressed = (buf[0] & 64) === 64;
        if (compressed && !this._extensions[PerMessageDeflate2.extensionName]) {
          const error = this.createError(
            RangeError,
            "RSV1 must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_RSV_1"
          );
          cb(error);
          return;
        }
        this._fin = (buf[0] & 128) === 128;
        this._opcode = buf[0] & 15;
        this._payloadLength = buf[1] & 127;
        if (this._opcode === 0) {
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (!this._fragmented) {
            const error = this.createError(
              RangeError,
              "invalid opcode 0",
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._opcode = this._fragmented;
        } else if (this._opcode === 1 || this._opcode === 2) {
          if (this._fragmented) {
            const error = this.createError(
              RangeError,
              `invalid opcode ${this._opcode}`,
              true,
              1002,
              "WS_ERR_INVALID_OPCODE"
            );
            cb(error);
            return;
          }
          this._compressed = compressed;
        } else if (this._opcode > 7 && this._opcode < 11) {
          if (!this._fin) {
            const error = this.createError(
              RangeError,
              "FIN must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_FIN"
            );
            cb(error);
            return;
          }
          if (compressed) {
            const error = this.createError(
              RangeError,
              "RSV1 must be clear",
              true,
              1002,
              "WS_ERR_UNEXPECTED_RSV_1"
            );
            cb(error);
            return;
          }
          if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
            const error = this.createError(
              RangeError,
              `invalid payload length ${this._payloadLength}`,
              true,
              1002,
              "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH"
            );
            cb(error);
            return;
          }
        } else {
          const error = this.createError(
            RangeError,
            `invalid opcode ${this._opcode}`,
            true,
            1002,
            "WS_ERR_INVALID_OPCODE"
          );
          cb(error);
          return;
        }
        if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
        this._masked = (buf[1] & 128) === 128;
        if (this._isServer) {
          if (!this._masked) {
            const error = this.createError(
              RangeError,
              "MASK must be set",
              true,
              1002,
              "WS_ERR_EXPECTED_MASK"
            );
            cb(error);
            return;
          }
        } else if (this._masked) {
          const error = this.createError(
            RangeError,
            "MASK must be clear",
            true,
            1002,
            "WS_ERR_UNEXPECTED_MASK"
          );
          cb(error);
          return;
        }
        if (this._payloadLength === 126) this._state = GET_PAYLOAD_LENGTH_16;
        else if (this._payloadLength === 127) this._state = GET_PAYLOAD_LENGTH_64;
        else this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+16).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength16(cb) {
        if (this._bufferedBytes < 2) {
          this._loop = false;
          return;
        }
        this._payloadLength = this.consume(2).readUInt16BE(0);
        this.haveLength(cb);
      }
      /**
       * Gets extended payload length (7+64).
       *
       * @param {Function} cb Callback
       * @private
       */
      getPayloadLength64(cb) {
        if (this._bufferedBytes < 8) {
          this._loop = false;
          return;
        }
        const buf = this.consume(8);
        const num = buf.readUInt32BE(0);
        if (num > Math.pow(2, 53 - 32) - 1) {
          const error = this.createError(
            RangeError,
            "Unsupported WebSocket frame: payload length > 2^53 - 1",
            false,
            1009,
            "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH"
          );
          cb(error);
          return;
        }
        this._payloadLength = num * Math.pow(2, 32) + buf.readUInt32BE(4);
        this.haveLength(cb);
      }
      /**
       * Payload length has been read.
       *
       * @param {Function} cb Callback
       * @private
       */
      haveLength(cb) {
        if (this._payloadLength && this._opcode < 8) {
          this._totalPayloadLength += this._payloadLength;
          if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
            const error = this.createError(
              RangeError,
              "Max payload size exceeded",
              false,
              1009,
              "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
            );
            cb(error);
            return;
          }
        }
        if (this._masked) this._state = GET_MASK;
        else this._state = GET_DATA;
      }
      /**
       * Reads mask bytes.
       *
       * @private
       */
      getMask() {
        if (this._bufferedBytes < 4) {
          this._loop = false;
          return;
        }
        this._mask = this.consume(4);
        this._state = GET_DATA;
      }
      /**
       * Reads data bytes.
       *
       * @param {Function} cb Callback
       * @private
       */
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
        this._mask = void 0;
        if (this._opcode > 7) {
          this.controlMessage(data, cb);
          return;
        }
        if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
          const error = this.createError(
            RangeError,
            "Too many message fragments",
            false,
            1008,
            "WS_ERR_TOO_MANY_BUFFERED_PARTS"
          );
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
      /**
       * Decompresses data.
       *
       * @param {Buffer} data Compressed data
       * @param {Function} cb Callback
       * @private
       */
      decompress(data, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        perMessageDeflate.decompress(data, this._fin, (err, buf) => {
          if (err) return cb(err);
          if (buf.length) {
            this._messageLength += buf.length;
            if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
              const error = this.createError(
                RangeError,
                "Max payload size exceeded",
                false,
                1009,
                "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"
              );
              cb(error);
              return;
            }
            this._fragments.push(buf);
          }
          this.dataMessage(cb);
          if (this._state === GET_INFO) this.startLoop(cb);
        });
      }
      /**
       * Handles a data message.
       *
       * @param {Function} cb Callback
       * @private
       */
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
            const error = this.createError(
              Error,
              "invalid UTF-8 sequence",
              true,
              1007,
              "WS_ERR_INVALID_UTF8"
            );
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
      /**
       * Handles a control message.
       *
       * @param {Buffer} data Data to handle
       * @return {(Error|RangeError|undefined)} A possible error
       * @private
       */
      controlMessage(data, cb) {
        if (this._opcode === 8) {
          if (data.length === 0) {
            this._loop = false;
            this.emit("conclude", 1005, EMPTY_BUFFER);
            this.end();
          } else {
            const code = data.readUInt16BE(0);
            if (!isValidStatusCode(code)) {
              const error = this.createError(
                RangeError,
                `invalid status code ${code}`,
                true,
                1002,
                "WS_ERR_INVALID_CLOSE_CODE"
              );
              cb(error);
              return;
            }
            const buf = new FastBuffer(
              data.buffer,
              data.byteOffset + 2,
              data.length - 2
            );
            if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
              const error = this.createError(
                Error,
                "invalid UTF-8 sequence",
                true,
                1007,
                "WS_ERR_INVALID_UTF8"
              );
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
      /**
       * Builds an error object.
       *
       * @param {function(new:Error|RangeError)} ErrorCtor The error constructor
       * @param {String} message The error message
       * @param {Boolean} prefix Specifies whether or not to add a default prefix to
       *     `message`
       * @param {Number} statusCode The status code
       * @param {String} errorCode The exposed error code
       * @return {(Error|RangeError)} The error
       * @private
       */
      createError(ErrorCtor, message, prefix, statusCode, errorCode) {
        this._loop = false;
        this._errored = true;
        const err = new ErrorCtor(
          prefix ? `Invalid WebSocket frame: ${message}` : message
        );
        Error.captureStackTrace(err, this.createError);
        err.code = errorCode;
        err[kStatusCode] = statusCode;
        return err;
      }
    };
    module2.exports = Receiver2;
  }
});

// node_modules/ws/lib/sender.js
var require_sender = __commonJS({
  "node_modules/ws/lib/sender.js"(exports2, module2) {
    "use strict";
    var { Duplex } = require("stream");
    var { randomFillSync } = require("crypto");
    var {
      types: { isUint8Array }
    } = require("util");
    var PerMessageDeflate2 = require_permessage_deflate();
    var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
    var { isBlob, isValidStatusCode } = require_validation();
    var { mask: applyMask, toBuffer } = require_buffer_util();
    var kByteLength = Symbol("kByteLength");
    var maskBuffer = Buffer.alloc(4);
    var RANDOM_POOL_SIZE = 8 * 1024;
    var randomPool;
    var randomPoolPointer = RANDOM_POOL_SIZE;
    var DEFAULT = 0;
    var DEFLATING = 1;
    var GET_BLOB_DATA = 2;
    var Sender2 = class _Sender {
      /**
       * Creates a Sender instance.
       *
       * @param {Duplex} socket The connection socket
       * @param {Object} [extensions] An object containing the negotiated extensions
       * @param {Function} [generateMask] The function used to generate the masking
       *     key
       */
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
        this[kWebSocket] = void 0;
      }
      /**
       * Frames a piece of data according to the HyBi WebSocket protocol.
       *
       * @param {(Buffer|String)} data The data to frame
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @return {(Buffer|String)[]} The framed data
       * @public
       */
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
              if (randomPool === void 0) {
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
          if ((!options.mask || skipMasking) && options[kByteLength] !== void 0) {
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
        if (options.rsv1) target[0] |= 64;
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
        if (!dataLength) return [target];
        if (skipMasking) return [target, data];
        if (merge) {
          applyMask(data, mask, target, offset, dataLength);
          return [target];
        }
        applyMask(data, mask, data, 0, dataLength);
        return [target, data];
      }
      /**
       * Sends a close message to the other peer.
       *
       * @param {Number} [code] The status code component of the body
       * @param {(String|Buffer)} [data] The message component of the body
       * @param {Boolean} [mask=false] Specifies whether or not to mask the message
       * @param {Function} [cb] Callback
       * @public
       */
      close(code, data, mask, cb) {
        let buf;
        if (code === void 0) {
          buf = EMPTY_BUFFER;
        } else if (typeof code !== "number" || !isValidStatusCode(code)) {
          throw new TypeError("First argument must be a valid error code number");
        } else if (data === void 0 || !data.length) {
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
          this.sendFrame(_Sender.frame(buf, options), cb);
        }
      }
      /**
       * Sends a ping message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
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
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a pong message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Boolean} [mask=false] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback
       * @public
       */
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
          this.sendFrame(_Sender.frame(data, options), cb);
        }
      }
      /**
       * Sends a data message to the other peer.
       *
       * @param {*} data The message to send
       * @param {Object} options Options object
       * @param {Boolean} [options.binary=false] Specifies whether `data` is binary
       *     or text
       * @param {Boolean} [options.compress=false] Specifies whether or not to
       *     compress `data`
       * @param {Boolean} [options.fin=false] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Function} [cb] Callback
       * @public
       */
      send(data, options, cb) {
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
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
        if (options.fin) this._firstFragment = true;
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
      /**
       * Gets the contents of a blob as binary data.
       *
       * @param {Blob} blob The blob
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     the data
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      getBlobData(blob, compress, options, cb) {
        this._bufferedBytes += options[kByteLength];
        this._state = GET_BLOB_DATA;
        blob.arrayBuffer().then((arrayBuffer) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while the blob was being read"
            );
            process.nextTick(callCallbacks, this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          const data = toBuffer(arrayBuffer);
          if (!compress) {
            this._state = DEFAULT;
            this.sendFrame(_Sender.frame(data, options), cb);
            this.dequeue();
          } else {
            this.dispatch(data, compress, options, cb);
          }
        }).catch((err) => {
          process.nextTick(onError, this, err, cb);
        });
      }
      /**
       * Dispatches a message.
       *
       * @param {(Buffer|String)} data The message to send
       * @param {Boolean} [compress=false] Specifies whether or not to compress
       *     `data`
       * @param {Object} options Options object
       * @param {Boolean} [options.fin=false] Specifies whether or not to set the
       *     FIN bit
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Boolean} [options.mask=false] Specifies whether or not to mask
       *     `data`
       * @param {Buffer} [options.maskBuffer] The buffer used to store the masking
       *     key
       * @param {Number} options.opcode The opcode
       * @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
       *     modified
       * @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
       *     RSV1 bit
       * @param {Function} [cb] Callback
       * @private
       */
      dispatch(data, compress, options, cb) {
        if (!compress) {
          this.sendFrame(_Sender.frame(data, options), cb);
          return;
        }
        const perMessageDeflate = this._extensions[PerMessageDeflate2.extensionName];
        this._bufferedBytes += options[kByteLength];
        this._state = DEFLATING;
        perMessageDeflate.compress(data, options.fin, (_, buf) => {
          if (this._socket.destroyed) {
            const err = new Error(
              "The socket was closed while data was being compressed"
            );
            callCallbacks(this, err, cb);
            return;
          }
          this._bufferedBytes -= options[kByteLength];
          this._state = DEFAULT;
          options.readOnly = false;
          this.sendFrame(_Sender.frame(buf, options), cb);
          this.dequeue();
        });
      }
      /**
       * Executes queued send operations.
       *
       * @private
       */
      dequeue() {
        while (this._state === DEFAULT && this._queue.length) {
          const params = this._queue.shift();
          this._bufferedBytes -= params[3][kByteLength];
          Reflect.apply(params[0], this, params.slice(1));
        }
      }
      /**
       * Enqueues a send operation.
       *
       * @param {Array} params Send operation parameters.
       * @private
       */
      enqueue(params) {
        this._bufferedBytes += params[3][kByteLength];
        this._queue.push(params);
      }
      /**
       * Sends a frame.
       *
       * @param {(Buffer | String)[]} list The frame to send
       * @param {Function} [cb] Callback
       * @private
       */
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
    };
    module2.exports = Sender2;
    function callCallbacks(sender, err, cb) {
      if (typeof cb === "function") cb(err);
      for (let i = 0; i < sender._queue.length; i++) {
        const params = sender._queue[i];
        const callback = params[params.length - 1];
        if (typeof callback === "function") callback(err);
      }
    }
    function onError(sender, err, cb) {
      callCallbacks(sender, err, cb);
      sender.onerror(err);
    }
  }
});

// node_modules/ws/lib/event-target.js
var require_event_target = __commonJS({
  "node_modules/ws/lib/event-target.js"(exports2, module2) {
    "use strict";
    var { kForOnEventAttribute, kListener } = require_constants();
    var kCode = Symbol("kCode");
    var kData = Symbol("kData");
    var kError = Symbol("kError");
    var kMessage = Symbol("kMessage");
    var kReason = Symbol("kReason");
    var kTarget = Symbol("kTarget");
    var kType = Symbol("kType");
    var kWasClean = Symbol("kWasClean");
    var Event = class {
      /**
       * Create a new `Event`.
       *
       * @param {String} type The name of the event
       * @throws {TypeError} If the `type` argument is not specified
       */
      constructor(type) {
        this[kTarget] = null;
        this[kType] = type;
      }
      /**
       * @type {*}
       */
      get target() {
        return this[kTarget];
      }
      /**
       * @type {String}
       */
      get type() {
        return this[kType];
      }
    };
    Object.defineProperty(Event.prototype, "target", { enumerable: true });
    Object.defineProperty(Event.prototype, "type", { enumerable: true });
    var CloseEvent = class extends Event {
      /**
       * Create a new `CloseEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {Number} [options.code=0] The status code explaining why the
       *     connection was closed
       * @param {String} [options.reason=''] A human-readable string explaining why
       *     the connection was closed
       * @param {Boolean} [options.wasClean=false] Indicates whether or not the
       *     connection was cleanly closed
       */
      constructor(type, options = {}) {
        super(type);
        this[kCode] = options.code === void 0 ? 0 : options.code;
        this[kReason] = options.reason === void 0 ? "" : options.reason;
        this[kWasClean] = options.wasClean === void 0 ? false : options.wasClean;
      }
      /**
       * @type {Number}
       */
      get code() {
        return this[kCode];
      }
      /**
       * @type {String}
       */
      get reason() {
        return this[kReason];
      }
      /**
       * @type {Boolean}
       */
      get wasClean() {
        return this[kWasClean];
      }
    };
    Object.defineProperty(CloseEvent.prototype, "code", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "reason", { enumerable: true });
    Object.defineProperty(CloseEvent.prototype, "wasClean", { enumerable: true });
    var ErrorEvent = class extends Event {
      /**
       * Create a new `ErrorEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.error=null] The error that generated this event
       * @param {String} [options.message=''] The error message
       */
      constructor(type, options = {}) {
        super(type);
        this[kError] = options.error === void 0 ? null : options.error;
        this[kMessage] = options.message === void 0 ? "" : options.message;
      }
      /**
       * @type {*}
       */
      get error() {
        return this[kError];
      }
      /**
       * @type {String}
       */
      get message() {
        return this[kMessage];
      }
    };
    Object.defineProperty(ErrorEvent.prototype, "error", { enumerable: true });
    Object.defineProperty(ErrorEvent.prototype, "message", { enumerable: true });
    var MessageEvent = class extends Event {
      /**
       * Create a new `MessageEvent`.
       *
       * @param {String} type The name of the event
       * @param {Object} [options] A dictionary object that allows for setting
       *     attributes via object members of the same name
       * @param {*} [options.data=null] The message content
       */
      constructor(type, options = {}) {
        super(type);
        this[kData] = options.data === void 0 ? null : options.data;
      }
      /**
       * @type {*}
       */
      get data() {
        return this[kData];
      }
    };
    Object.defineProperty(MessageEvent.prototype, "data", { enumerable: true });
    var EventTarget = {
      /**
       * Register an event listener.
       *
       * @param {String} type A string representing the event type to listen for
       * @param {(Function|Object)} handler The listener to add
       * @param {Object} [options] An options object specifies characteristics about
       *     the event listener
       * @param {Boolean} [options.once=false] A `Boolean` indicating that the
       *     listener should be invoked at most once after being added. If `true`,
       *     the listener would be automatically removed when invoked.
       * @public
       */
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
      /**
       * Remove an event listener.
       *
       * @param {String} type A string representing the event type to remove
       * @param {(Function|Object)} handler The listener to remove
       * @public
       */
      removeEventListener(type, handler) {
        for (const listener of this.listeners(type)) {
          if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
            this.removeListener(type, listener);
            break;
          }
        }
      }
    };
    module2.exports = {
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
  }
});

// node_modules/ws/lib/extension.js
var require_extension = __commonJS({
  "node_modules/ws/lib/extension.js"(exports2, module2) {
    "use strict";
    var { tokenChars } = require_validation();
    function push(dest, name, elem) {
      if (dest[name] === void 0) dest[name] = [elem];
      else dest[name].push(elem);
    }
    function parse(header) {
      const offers = /* @__PURE__ */ Object.create(null);
      let params = /* @__PURE__ */ Object.create(null);
      let mustUnescape = false;
      let isEscaping = false;
      let inQuotes = false;
      let extensionName;
      let paramName;
      let start = -1;
      let code = -1;
      let end = -1;
      let i = 0;
      for (; i < header.length; i++) {
        code = header.charCodeAt(i);
        if (extensionName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (i !== 0 && (code === 32 || code === 9)) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            const name = header.slice(start, end);
            if (code === 44) {
              push(offers, name, params);
              params = /* @__PURE__ */ Object.create(null);
            } else {
              extensionName = name;
            }
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        } else if (paramName === void 0) {
          if (end === -1 && tokenChars[code] === 1) {
            if (start === -1) start = i;
          } else if (code === 32 || code === 9) {
            if (end === -1 && start !== -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            push(params, header.slice(start, end), true);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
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
            if (start === -1) start = i;
            else if (!mustUnescape) mustUnescape = true;
            isEscaping = false;
          } else if (inQuotes) {
            if (tokenChars[code] === 1) {
              if (start === -1) start = i;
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
            if (start === -1) start = i;
          } else if (start !== -1 && (code === 32 || code === 9)) {
            if (end === -1) end = i;
          } else if (code === 59 || code === 44) {
            if (start === -1) {
              throw new SyntaxError(`Unexpected character at index ${i}`);
            }
            if (end === -1) end = i;
            let value = header.slice(start, end);
            if (mustUnescape) {
              value = value.replace(/\\/g, "");
              mustUnescape = false;
            }
            push(params, paramName, value);
            if (code === 44) {
              push(offers, extensionName, params);
              params = /* @__PURE__ */ Object.create(null);
              extensionName = void 0;
            }
            paramName = void 0;
            start = end = -1;
          } else {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
        }
      }
      if (start === -1 || inQuotes || code === 32 || code === 9) {
        throw new SyntaxError("Unexpected end of input");
      }
      if (end === -1) end = i;
      const token = header.slice(start, end);
      if (extensionName === void 0) {
        push(offers, token, params);
      } else {
        if (paramName === void 0) {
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
      return Object.keys(extensions).map((extension2) => {
        let configurations = extensions[extension2];
        if (!Array.isArray(configurations)) configurations = [configurations];
        return configurations.map((params) => {
          return [extension2].concat(
            Object.keys(params).map((k) => {
              let values = params[k];
              if (!Array.isArray(values)) values = [values];
              return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
            })
          ).join("; ");
        }).join(", ");
      }).join(", ");
    }
    module2.exports = { format, parse };
  }
});

// node_modules/ws/lib/websocket.js
var require_websocket = __commonJS({
  "node_modules/ws/lib/websocket.js"(exports2, module2) {
    "use strict";
    var EventEmitter2 = require("events");
    var https3 = require("https");
    var http3 = require("http");
    var net = require("net");
    var querystring = require("querystring");
    var tls = require("tls");
    var { randomBytes: randomBytes3, createHash } = require("crypto");
    var { Duplex, Readable } = require("stream");
    var { URL: URL2 } = require("url");
    var PerMessageDeflate2 = require_permessage_deflate();
    var Receiver2 = require_receiver();
    var Sender2 = require_sender();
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
    var kAborted = Symbol("kAborted");
    var protocolVersions = [8, 13];
    var readyStates = ["CONNECTING", "OPEN", "CLOSING", "CLOSED"];
    var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;
    var WebSocket2 = class _WebSocket extends EventEmitter2 {
      /**
       * Create a new `WebSocket`.
       *
       * @param {(String|URL)} address The URL to which to connect
       * @param {(String|String[])} [protocols] The subprotocols
       * @param {Object} [options] Connection options
       */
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
        this._readyState = _WebSocket.CONNECTING;
        this._receiver = null;
        this._sender = null;
        this._socket = null;
        if (address !== null) {
          this._bufferedAmount = 0;
          this._isServer = false;
          this._redirects = 0;
          if (protocols === void 0) {
            if (!options || options.protocols === void 0) {
              protocols = [];
            } else if (Array.isArray(options.protocols)) {
              protocols = options.protocols;
            } else {
              protocols = [options.protocols];
            }
          } else if (!Array.isArray(protocols)) {
            if (typeof protocols === "object" && protocols !== null) {
              options = protocols;
              if (options.protocols === void 0) {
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
      /**
       * For historical reasons, the custom "nodebuffer" type is used by the default
       * instead of "blob".
       *
       * @type {String}
       */
      get binaryType() {
        return this._binaryType;
      }
      set binaryType(type) {
        if (!BINARY_TYPES.includes(type)) return;
        this._binaryType = type;
        if (this._receiver) this._receiver._binaryType = type;
      }
      /**
       * @type {Number}
       */
      get bufferedAmount() {
        if (!this._socket) return this._bufferedAmount;
        return this._socket._writableState.length + this._sender._bufferedBytes;
      }
      /**
       * @type {String}
       */
      get extensions() {
        return Object.keys(this._extensions).join();
      }
      /**
       * @type {Boolean}
       */
      get isPaused() {
        return this._paused;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onclose() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onerror() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onopen() {
        return null;
      }
      /**
       * @type {Function}
       */
      /* istanbul ignore next */
      get onmessage() {
        return null;
      }
      /**
       * @type {String}
       */
      get protocol() {
        return this._protocol;
      }
      /**
       * @type {Number}
       */
      get readyState() {
        return this._readyState;
      }
      /**
       * @type {String}
       */
      get url() {
        return this._url;
      }
      /**
       * Set up the socket and the internal resources.
       *
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Object} options Options object
       * @param {Boolean} [options.allowSynchronousEvents=false] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Function} [options.generateMask] The function used to generate the
       *     masking key
       * @param {Number} [options.maxBufferedChunks=0] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=0] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=0] The maximum allowed message size
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @private
       */
      setSocket(socket, head, options) {
        const receiver = new Receiver2({
          allowSynchronousEvents: options.allowSynchronousEvents,
          binaryType: this.binaryType,
          extensions: this._extensions,
          isServer: this._isServer,
          maxBufferedChunks: options.maxBufferedChunks,
          maxFragments: options.maxFragments,
          maxPayload: options.maxPayload,
          skipUTF8Validation: options.skipUTF8Validation
        });
        const sender = new Sender2(socket, this._extensions, options.generateMask);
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
        if (socket.setTimeout) socket.setTimeout(0);
        if (socket.setNoDelay) socket.setNoDelay();
        if (head.length > 0) socket.unshift(head);
        socket.on("close", socketOnClose);
        socket.on("data", socketOnData);
        socket.on("end", socketOnEnd);
        socket.on("error", socketOnError);
        this._readyState = _WebSocket.OPEN;
        this.emit("open");
      }
      /**
       * Emit the `'close'` event.
       *
       * @private
       */
      emitClose() {
        if (!this._socket) {
          this._readyState = _WebSocket.CLOSED;
          this.emit("close", this._closeCode, this._closeMessage);
          return;
        }
        if (this._extensions[PerMessageDeflate2.extensionName]) {
          this._extensions[PerMessageDeflate2.extensionName].cleanup();
        }
        this._receiver.removeAllListeners();
        this._readyState = _WebSocket.CLOSED;
        this.emit("close", this._closeCode, this._closeMessage);
      }
      /**
       * Start a closing handshake.
       *
       *          +----------+   +-----------+   +----------+
       *     - - -|ws.close()|-->|close frame|-->|ws.close()|- - -
       *    |     +----------+   +-----------+   +----------+     |
       *          +----------+   +-----------+         |
       * CLOSING  |ws.close()|<--|close frame|<--+-----+       CLOSING
       *          +----------+   +-----------+   |
       *    |           |                        |   +---+        |
       *                +------------------------+-->|fin| - - - -
       *    |         +---+                      |   +---+
       *     - - - - -|fin|<---------------------+
       *              +---+
       *
       * @param {Number} [code] Status code explaining why the connection is closing
       * @param {(String|Buffer)} [data] The reason why the connection is
       *     closing
       * @public
       */
      close(code, data) {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this.readyState === _WebSocket.CLOSING) {
          if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) {
            this._socket.end();
          }
          return;
        }
        this._sender.close(code, data, !this._isServer, (err) => {
          if (err) return;
          this._closeFrameSent = true;
          if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) {
            this._socket.end();
          }
        });
        this._readyState = _WebSocket.CLOSING;
        setCloseTimer(this);
      }
      /**
       * Pause the socket.
       *
       * @public
       */
      pause() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = true;
        this._socket.pause();
      }
      /**
       * Send a ping.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the ping is sent
       * @public
       */
      ping(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.ping(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Send a pong.
       *
       * @param {*} [data] The data to send
       * @param {Boolean} [mask] Indicates whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when the pong is sent
       * @public
       */
      pong(data, mask, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof data === "function") {
          cb = data;
          data = mask = void 0;
        } else if (typeof mask === "function") {
          cb = mask;
          mask = void 0;
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
          sendAfterClose(this, data, cb);
          return;
        }
        if (mask === void 0) mask = !this._isServer;
        this._sender.pong(data || EMPTY_BUFFER, mask, cb);
      }
      /**
       * Resume the socket.
       *
       * @public
       */
      resume() {
        if (this.readyState === _WebSocket.CONNECTING || this.readyState === _WebSocket.CLOSED) {
          return;
        }
        this._paused = false;
        if (!this._receiver._writableState.needDrain) this._socket.resume();
      }
      /**
       * Send a data message.
       *
       * @param {*} data The message to send
       * @param {Object} [options] Options object
       * @param {Boolean} [options.binary] Specifies whether `data` is binary or
       *     text
       * @param {Boolean} [options.compress] Specifies whether or not to compress
       *     `data`
       * @param {Boolean} [options.fin=true] Specifies whether the fragment is the
       *     last one
       * @param {Boolean} [options.mask] Specifies whether or not to mask `data`
       * @param {Function} [cb] Callback which is executed when data is written out
       * @public
       */
      send(data, options, cb) {
        if (this.readyState === _WebSocket.CONNECTING) {
          throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
        }
        if (typeof options === "function") {
          cb = options;
          options = {};
        }
        if (typeof data === "number") data = data.toString();
        if (this.readyState !== _WebSocket.OPEN) {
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
        if (!this._extensions[PerMessageDeflate2.extensionName]) {
          opts.compress = false;
        }
        this._sender.send(data || EMPTY_BUFFER, opts, cb);
      }
      /**
       * Forcibly close the connection.
       *
       * @public
       */
      terminate() {
        if (this.readyState === _WebSocket.CLOSED) return;
        if (this.readyState === _WebSocket.CONNECTING) {
          const msg = "WebSocket was closed before the connection was established";
          abortHandshake(this, this._req, msg);
          return;
        }
        if (this._socket) {
          this._readyState = _WebSocket.CLOSING;
          this._socket.destroy();
        }
      }
    };
    Object.defineProperty(WebSocket2, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2.prototype, "CONNECTING", {
      enumerable: true,
      value: readyStates.indexOf("CONNECTING")
    });
    Object.defineProperty(WebSocket2, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2.prototype, "OPEN", {
      enumerable: true,
      value: readyStates.indexOf("OPEN")
    });
    Object.defineProperty(WebSocket2, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSING", {
      enumerable: true,
      value: readyStates.indexOf("CLOSING")
    });
    Object.defineProperty(WebSocket2, "CLOSED", {
      enumerable: true,
      value: readyStates.indexOf("CLOSED")
    });
    Object.defineProperty(WebSocket2.prototype, "CLOSED", {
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
      Object.defineProperty(WebSocket2.prototype, property, { enumerable: true });
    });
    ["open", "error", "close", "message"].forEach((method) => {
      Object.defineProperty(WebSocket2.prototype, `on${method}`, {
        enumerable: true,
        get() {
          for (const listener of this.listeners(method)) {
            if (listener[kForOnEventAttribute]) return listener[kListener];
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
          if (typeof handler !== "function") return;
          this.addEventListener(method, handler, {
            [kForOnEventAttribute]: true
          });
        }
      });
    });
    WebSocket2.prototype.addEventListener = addEventListener;
    WebSocket2.prototype.removeEventListener = removeEventListener;
    module2.exports = WebSocket2;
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
        socketPath: void 0,
        hostname: void 0,
        protocol: void 0,
        protocols: void 0,
        timeout: void 0,
        method: "GET",
        host: void 0,
        path: void 0,
        port: void 0
      };
      if (!protocolVersions.includes(opts.protocolVersion)) {
        throw new RangeError(
          `Unsupported protocol version: ${opts.protocolVersion} (supported versions: ${protocolVersions.join(", ")})`
        );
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
        invalidUrlMessage = `The URL's protocol must be one of "ws:", "wss:", "http:", "https:", or "ws+unix:"`;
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
      const key = randomBytes3(16).toString("base64");
      const request = isSecure ? https3.request : http3.request;
      const protocolSet = /* @__PURE__ */ new Set();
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
        perMessageDeflate = new PerMessageDeflate2({
          ...opts.perMessageDeflate,
          isServer: false,
          maxPayload: opts.maxPayload
        });
        opts.headers["Sec-WebSocket-Extensions"] = format({
          [PerMessageDeflate2.extensionName]: perMessageDeflate.offer()
        });
      }
      if (protocols.length) {
        for (const protocol of protocols) {
          if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) {
            throw new SyntaxError(
              "An invalid or duplicated subprotocol was specified"
            );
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
            for (const [key2, value] of Object.entries(headers)) {
              options.headers[key2.toLowerCase()] = value;
            }
          }
        } else if (websocket.listenerCount("redirect") === 0) {
          const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
          if (!isSameHost || websocket._originalSecure && !isSecure) {
            delete opts.headers.authorization;
            delete opts.headers.cookie;
            if (!isSameHost) delete opts.headers.host;
            opts.auth = void 0;
          }
        }
        if (opts.auth && !options.headers.authorization) {
          options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
        }
        try {
          req = websocket._req = request(opts);
        } catch (err) {
          if (websocket._redirects === 0) throw err;
          emitErrorAndClose(websocket, err);
          return;
        }
        if (websocket._redirects) {
          websocket.emit("redirect", websocket.url, req);
        }
      } else {
        req = websocket._req = request(opts);
      }
      if (opts.timeout) {
        req.on("timeout", () => {
          abortHandshake(websocket, req, "Opening handshake has timed out");
        });
      }
      req.on("error", (err) => {
        if (req === null || req[kAborted]) return;
        req = websocket._req = null;
        emitErrorAndClose(websocket, err);
      });
      req.on("response", (res) => {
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
          abortHandshake(
            websocket,
            req,
            `Unexpected server response: ${res.statusCode}`
          );
        }
      });
      req.on("upgrade", (res, socket, head) => {
        websocket.emit("upgrade", res);
        if (websocket.readyState !== WebSocket2.CONNECTING) return;
        req = websocket._req = null;
        const upgrade = res.headers.upgrade;
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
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
        if (serverProt !== void 0) {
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
        if (serverProt) websocket._protocol = serverProt;
        const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
        if (secWebSocketExtensions !== void 0) {
          if (!perMessageDeflate) {
            const message = "Server sent a Sec-WebSocket-Extensions header but no extension was requested";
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
          if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate2.extensionName) {
            const message = "Server indicated an extension that was not requested";
            abortHandshake(websocket, socket, message);
            return;
          }
          try {
            perMessageDeflate.accept(extensions[PerMessageDeflate2.extensionName]);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Extensions header";
            abortHandshake(websocket, socket, message);
            return;
          }
          websocket._extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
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
      websocket._readyState = WebSocket2.CLOSING;
      websocket._errorEmitted = true;
      websocket.emit("error", err);
      websocket.emitClose();
    }
    function netConnect(options) {
      options.path = options.socketPath;
      return net.connect(options);
    }
    function tlsConnect(options) {
      options.path = void 0;
      if (!options.servername && options.servername !== "") {
        options.servername = net.isIP(options.host) ? "" : options.host;
      }
      return tls.connect(options);
    }
    function abortHandshake(websocket, stream, message) {
      websocket._readyState = WebSocket2.CLOSING;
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
        if (websocket._socket) websocket._sender._bufferedBytes += length;
        else websocket._bufferedAmount += length;
      }
      if (cb) {
        const err = new Error(
          `WebSocket is not open: readyState ${websocket.readyState} (${readyStates[websocket.readyState]})`
        );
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
      if (websocket._socket[kWebSocket] === void 0) return;
      websocket._socket.removeListener("data", socketOnData);
      process.nextTick(resume, websocket._socket);
      if (code === 1005) websocket.close();
      else websocket.close(code, reason);
    }
    function receiverOnDrain() {
      const websocket = this[kWebSocket];
      if (!websocket.isPaused) websocket._socket.resume();
    }
    function receiverOnError(err) {
      const websocket = this[kWebSocket];
      if (websocket._socket[kWebSocket] !== void 0) {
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
      if (websocket._autoPong && websocket.readyState === WebSocket2.OPEN) {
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
      if (websocket.readyState === WebSocket2.CLOSED) return;
      if (websocket.readyState === WebSocket2.OPEN) {
        websocket._readyState = WebSocket2.CLOSING;
        setCloseTimer(websocket);
      }
      this._socket.end();
      if (!websocket._errorEmitted) {
        websocket._errorEmitted = true;
        websocket.emit("error", err);
      }
    }
    function setCloseTimer(websocket) {
      websocket._closeTimer = setTimeout(
        websocket._socket.destroy.bind(websocket._socket),
        websocket._closeTimeout
      );
    }
    function socketOnClose() {
      const websocket = this[kWebSocket];
      this.removeListener("close", socketOnClose);
      this.removeListener("data", socketOnData);
      this.removeListener("end", socketOnEnd);
      websocket._readyState = WebSocket2.CLOSING;
      if (!this._readableState.endEmitted && !websocket._closeFrameReceived && !websocket._receiver._writableState.errorEmitted && this._readableState.length !== 0) {
        const chunk = this.read(this._readableState.length);
        websocket._receiver.write(chunk);
      }
      websocket._receiver.end();
      this[kWebSocket] = void 0;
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
      websocket._readyState = WebSocket2.CLOSING;
      websocket._receiver.end();
      this.end();
    }
    function socketOnError() {
      const websocket = this[kWebSocket];
      this.removeListener("error", socketOnError);
      this.on("error", NOOP);
      if (websocket) {
        websocket._readyState = WebSocket2.CLOSING;
        this.destroy();
      }
    }
  }
});

// node_modules/ws/lib/stream.js
var require_stream = __commonJS({
  "node_modules/ws/lib/stream.js"(exports2, module2) {
    "use strict";
    var WebSocket2 = require_websocket();
    var { Duplex } = require("stream");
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
    function createWebSocketStream2(ws, options) {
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
        if (!duplex.push(data)) ws.pause();
      });
      ws.once("error", function error(err) {
        if (duplex.destroyed) return;
        terminateOnDestroy = false;
        duplex.destroy(err);
      });
      ws.once("close", function close() {
        if (duplex.destroyed) return;
        duplex.push(null);
      });
      duplex._destroy = function(err, callback) {
        if (ws.readyState === ws.CLOSED) {
          callback(err);
          process.nextTick(emitClose, duplex);
          return;
        }
        let called = false;
        ws.once("error", function error(err2) {
          called = true;
          callback(err2);
        });
        ws.once("close", function close() {
          if (!called) callback(err);
          process.nextTick(emitClose, duplex);
        });
        if (terminateOnDestroy) ws.terminate();
      };
      duplex._final = function(callback) {
        if (ws.readyState === ws.CONNECTING) {
          ws.once("open", function open() {
            duplex._final(callback);
          });
          return;
        }
        if (ws._socket === null) return;
        if (ws._socket._writableState.finished) {
          callback();
          if (duplex._readableState.endEmitted) duplex.destroy();
        } else {
          ws._socket.once("finish", function finish() {
            callback();
          });
          ws.close();
        }
      };
      duplex._read = function() {
        if (ws.isPaused) ws.resume();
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
    module2.exports = createWebSocketStream2;
  }
});

// node_modules/ws/lib/subprotocol.js
var require_subprotocol = __commonJS({
  "node_modules/ws/lib/subprotocol.js"(exports2, module2) {
    "use strict";
    var { tokenChars } = require_validation();
    function parse(header) {
      const protocols = /* @__PURE__ */ new Set();
      let start = -1;
      let end = -1;
      let i = 0;
      for (i; i < header.length; i++) {
        const code = header.charCodeAt(i);
        if (end === -1 && tokenChars[code] === 1) {
          if (start === -1) start = i;
        } else if (i !== 0 && (code === 32 || code === 9)) {
          if (end === -1 && start !== -1) end = i;
        } else if (code === 44) {
          if (start === -1) {
            throw new SyntaxError(`Unexpected character at index ${i}`);
          }
          if (end === -1) end = i;
          const protocol2 = header.slice(start, end);
          if (protocols.has(protocol2)) {
            throw new SyntaxError(`The "${protocol2}" subprotocol is duplicated`);
          }
          protocols.add(protocol2);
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
    module2.exports = { parse };
  }
});

// node_modules/ws/lib/websocket-server.js
var require_websocket_server = __commonJS({
  "node_modules/ws/lib/websocket-server.js"(exports2, module2) {
    "use strict";
    var EventEmitter2 = require("events");
    var http3 = require("http");
    var { Duplex } = require("stream");
    var { createHash } = require("crypto");
    var extension2 = require_extension();
    var PerMessageDeflate2 = require_permessage_deflate();
    var subprotocol2 = require_subprotocol();
    var WebSocket2 = require_websocket();
    var { CLOSE_TIMEOUT, GUID, kWebSocket } = require_constants();
    var keyRegex = /^[+/0-9A-Za-z]{22}==$/;
    var RUNNING = 0;
    var CLOSING = 1;
    var CLOSED = 2;
    var WebSocketServer2 = class extends EventEmitter2 {
      /**
       * Create a `WebSocketServer` instance.
       *
       * @param {Object} options Configuration options
       * @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
       *     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
       *     multiple times in the same tick
       * @param {Boolean} [options.autoPong=true] Specifies whether or not to
       *     automatically send a pong in response to a ping
       * @param {Number} [options.backlog=511] The maximum length of the queue of
       *     pending connections
       * @param {Boolean} [options.clientTracking=true] Specifies whether or not to
       *     track clients
       * @param {Number} [options.closeTimeout=30000] Duration in milliseconds to
       *     wait for the closing handshake to finish after `websocket.close()` is
       *     called
       * @param {Function} [options.handleProtocols] A hook to handle protocols
       * @param {String} [options.host] The hostname where to bind the server
       * @param {Number} [options.maxBufferedChunks=262144] The maximum number of
       *     buffered data chunks
       * @param {Number} [options.maxFragments=16384] The maximum number of message
       *     fragments
       * @param {Number} [options.maxPayload=104857600] The maximum allowed message
       *     size
       * @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
       *     pending automatic pongs
       * @param {Boolean} [options.noServer=false] Enable no server mode
       * @param {String} [options.path] Accept only connections matching this path
       * @param {(Boolean|Object)} [options.perMessageDeflate=false] Enable/disable
       *     permessage-deflate
       * @param {Number} [options.port] The port where to bind the server
       * @param {(http.Server|https.Server)} [options.server] A pre-created HTTP/S
       *     server to use
       * @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
       *     not to skip UTF-8 validation for text and close messages
       * @param {Function} [options.verifyClient] A hook to reject connections
       * @param {Function} [options.WebSocket=WebSocket] Specifies the `WebSocket`
       *     class to use. It must be the `WebSocket` class or class that extends it
       * @param {Function} [callback] A listener for the `listening` event
       */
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
          // use default (511 as implemented in net.js)
          server: null,
          host: null,
          path: null,
          port: null,
          WebSocket: WebSocket2,
          ...options
        };
        if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) {
          throw new TypeError(
            'One and only one of the "port", "server", or "noServer" options must be specified'
          );
        }
        if (options.port != null) {
          this._server = http3.createServer((req, res) => {
            const body = http3.STATUS_CODES[426];
            res.writeHead(426, {
              "Content-Length": body.length,
              "Content-Type": "text/plain"
            });
            res.end(body);
          });
          this._server.listen(
            options.port,
            options.host,
            options.backlog,
            callback
          );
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
        if (options.perMessageDeflate === true) options.perMessageDeflate = {};
        if (options.clientTracking) {
          this.clients = /* @__PURE__ */ new Set();
          this._shouldEmitClose = false;
        }
        this.options = options;
        this._state = RUNNING;
      }
      /**
       * Returns the bound address, the address family name, and port of the server
       * as reported by the operating system if listening on an IP socket.
       * If the server is listening on a pipe or UNIX domain socket, the name is
       * returned as a string.
       *
       * @return {(Object|String|null)} The address of the server
       * @public
       */
      address() {
        if (this.options.noServer) {
          throw new Error('The server is operating in "noServer" mode');
        }
        if (!this._server) return null;
        return this._server.address();
      }
      /**
       * Stop the server from accepting new connections and emit the `'close'` event
       * when all existing connections are closed.
       *
       * @param {Function} [cb] A one-time listener for the `'close'` event
       * @public
       */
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
        if (cb) this.once("close", cb);
        if (this._state === CLOSING) return;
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
      /**
       * See if a given request should be handled by this server instance.
       *
       * @param {http.IncomingMessage} req Request object to inspect
       * @return {Boolean} `true` if the request is valid, else `false`
       * @public
       */
      shouldHandle(req) {
        if (this.options.path) {
          const index = req.url.indexOf("?");
          const pathname = index !== -1 ? req.url.slice(0, index) : req.url;
          if (pathname !== this.options.path) return false;
        }
        return true;
      }
      /**
       * Handle a HTTP Upgrade request.
       *
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @public
       */
      handleUpgrade(req, socket, head, cb) {
        socket.on("error", socketOnError);
        const key = req.headers["sec-websocket-key"];
        const upgrade = req.headers.upgrade;
        const version = req.headers["sec-websocket-version"];
        if (req.method !== "GET") {
          const message = "Invalid HTTP method";
          abortHandshakeOrEmitwsClientError(this, req, socket, 405, message);
          return;
        }
        if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
          const message = "Invalid Upgrade header";
          abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
          return;
        }
        if (key === void 0 || !keyRegex.test(key)) {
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
        let protocols = /* @__PURE__ */ new Set();
        if (secWebSocketProtocol !== void 0) {
          try {
            protocols = subprotocol2.parse(secWebSocketProtocol);
          } catch (err) {
            const message = "Invalid Sec-WebSocket-Protocol header";
            abortHandshakeOrEmitwsClientError(this, req, socket, 400, message);
            return;
          }
        }
        const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
        const extensions = {};
        if (this.options.perMessageDeflate && secWebSocketExtensions !== void 0) {
          const perMessageDeflate = new PerMessageDeflate2({
            ...this.options.perMessageDeflate,
            isServer: true,
            maxPayload: this.options.maxPayload
          });
          try {
            const offers = extension2.parse(secWebSocketExtensions);
            if (offers[PerMessageDeflate2.extensionName]) {
              perMessageDeflate.accept(offers[PerMessageDeflate2.extensionName]);
              extensions[PerMessageDeflate2.extensionName] = perMessageDeflate;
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
              this.completeUpgrade(
                extensions,
                key,
                protocols,
                req,
                socket,
                head,
                cb
              );
            });
            return;
          }
          if (!this.options.verifyClient(info)) return abortHandshake(socket, 401);
        }
        this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
      }
      /**
       * Upgrade the connection to WebSocket.
       *
       * @param {Object} extensions The accepted extensions
       * @param {String} key The value of the `Sec-WebSocket-Key` header
       * @param {Set} protocols The subprotocols
       * @param {http.IncomingMessage} req The request object
       * @param {Duplex} socket The network socket between the server and client
       * @param {Buffer} head The first packet of the upgraded stream
       * @param {Function} cb Callback
       * @throws {Error} If called more than once with the same socket
       * @private
       */
      completeUpgrade(extensions, key, protocols, req, socket, head, cb) {
        if (!socket.readable || !socket.writable) return socket.destroy();
        if (socket[kWebSocket]) {
          throw new Error(
            "server.handleUpgrade() was called more than once with the same socket, possibly due to a misconfiguration"
          );
        }
        if (this._state > RUNNING) return abortHandshake(socket, 503);
        const digest = createHash("sha1").update(key + GUID).digest("base64");
        const headers = [
          "HTTP/1.1 101 Switching Protocols",
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Accept: ${digest}`
        ];
        const ws = new this.options.WebSocket(null, void 0, this.options);
        if (protocols.size) {
          const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
          if (protocol) {
            headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
            ws._protocol = protocol;
          }
        }
        if (extensions[PerMessageDeflate2.extensionName]) {
          const params = extensions[PerMessageDeflate2.extensionName].params;
          const value = extension2.format({
            [PerMessageDeflate2.extensionName]: [params]
          });
          headers.push(`Sec-WebSocket-Extensions: ${value}`);
          ws._extensions = extensions;
        }
        this.emit("headers", headers, req);
        socket.write(headers.concat("\r\n").join("\r\n"));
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
    };
    module2.exports = WebSocketServer2;
    function addListeners(server, map) {
      for (const event of Object.keys(map)) server.on(event, map[event]);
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
      message = message || http3.STATUS_CODES[code];
      headers = {
        Connection: "close",
        "Content-Type": "text/html",
        "Content-Length": Buffer.byteLength(message),
        ...headers
      };
      socket.once("finish", socket.destroy);
      socket.end(
        `HTTP/1.1 ${code} ${http3.STATUS_CODES[code]}\r
` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message
      );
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
  }
});

// src/extension.ts
var extension_exports = {};
__export(extension_exports, {
  activate: () => activate,
  deactivate: () => deactivate
});
module.exports = __toCommonJS(extension_exports);
var path4 = __toESM(require("path"));
var vscode4 = __toESM(require("vscode"));

// src/hostServer.ts
var http = __toESM(require("http"));
var fs = __toESM(require("fs"));
var path = __toESM(require("path"));
var os = __toESM(require("os"));
var crypto = __toESM(require("crypto"));

// node_modules/ws/wrapper.mjs
var import_stream = __toESM(require_stream(), 1);
var import_extension = __toESM(require_extension(), 1);
var import_permessage_deflate = __toESM(require_permessage_deflate(), 1);
var import_receiver = __toESM(require_receiver(), 1);
var import_sender = __toESM(require_sender(), 1);
var import_subprotocol = __toESM(require_subprotocol(), 1);
var import_websocket = __toESM(require_websocket(), 1);
var import_websocket_server = __toESM(require_websocket_server(), 1);

// src/protocol.ts
var PARTICIPANT_COLORS = [
  "#E06C75",
  "#61AFEF",
  "#98C379",
  "#E5C07B",
  "#C678DD",
  "#56B6C2",
  "#D19A66",
  "#F07178"
];

// src/ot.ts
function applyEditsToText(text, edits) {
  let result = text;
  for (const edit of edits) {
    const start = Math.max(0, Math.min(edit.offset, result.length));
    const end = Math.max(start, Math.min(start + edit.length, result.length));
    result = result.slice(0, start) + edit.text + result.slice(end);
  }
  return result;
}
function transformEdit(op, against, opHasPriority = false) {
  const delta = against.text.length - against.length;
  const aStart = against.offset;
  const aEnd = against.offset + against.length;
  const bStart = op.offset;
  const bEnd = op.offset + op.length;
  if (bEnd < aStart || bEnd === aStart && op.length === 0 && !opHasPriority && against.length === 0 && aStart === bStart) {
    if (bEnd < aStart) {
      return { ...op };
    }
  }
  if (bEnd <= aStart) {
    if (bEnd === aStart && bStart === aStart && against.length === 0 && !opHasPriority) {
      return { offset: op.offset + delta, length: op.length, text: op.text };
    }
    return { ...op };
  }
  if (bStart >= aEnd) {
    return {
      offset: op.offset + delta,
      length: op.length,
      text: op.text
    };
  }
  if (bStart >= aStart && bEnd <= aEnd) {
    return {
      offset: aStart + against.text.length,
      length: 0,
      text: op.text
    };
  }
  if (aStart >= bStart && aEnd <= bEnd) {
    return {
      offset: bStart,
      length: op.length + delta,
      text: op.text
    };
  }
  if (bStart < aStart && bEnd > aStart && bEnd <= aEnd) {
    return {
      offset: bStart,
      length: aStart - bStart,
      text: op.text
    };
  }
  const overlap = aEnd - bStart;
  return {
    offset: aStart + against.text.length,
    length: Math.max(0, op.length - overlap),
    text: op.text
  };
}
function transformEditsAgainstOne(ops, against, opHasPriority = false) {
  return ops.map((op) => transformEdit(op, against, opHasPriority));
}
function transformEdits(ops, history, opHasPriority = false) {
  let current = ops.map((e) => ({ ...e }));
  for (const h of history) {
    current = transformEditsAgainstOne(current, h, opHasPriority);
  }
  return current;
}

// src/hostServer.ts
var HostServer = class {
  constructor(workspaceRoot, workspaceName, hostName, hostColor, initialReadOnly, callbacks, options) {
    this.workspaceRoot = workspaceRoot;
    this.workspaceName = workspaceName;
    this.callbacks = callbacks;
    this.sessionId = options?.fixedSessionId || crypto.randomBytes(6).toString("hex");
    this.token = options?.fixedToken || crypto.randomBytes(4).toString("hex");
    this.companionIds = new Set(options?.companionIds ?? []);
    this.readOnly = initialReadOnly;
    this.hostParticipant = {
      id: "host",
      name: hostName || "Host",
      color: hostColor || PARTICIPANT_COLORS[0],
      isHost: true,
      canFreeHand: true,
      activeFile: null,
      selections: []
    };
  }
  httpServer = null;
  wss = null;
  clients = /* @__PURE__ */ new Map();
  docStates = /* @__PURE__ */ new Map();
  heartbeatTimer = null;
  companionIds;
  sessionId;
  token;
  port = 0;
  readOnly;
  hostParticipant;
  async start(preferredPort) {
    return new Promise((resolve2, reject) => {
      const server = http.createServer((req, res) => {
        const reqPath = (req.url || "/").split("?")[0];
        if (reqPath === "/vibetogether/status") {
          const payload = {
            ok: true,
            sessionId: this.sessionId,
            workspaceName: this.workspaceName,
            hostName: this.hostParticipant.name,
            hostColor: this.hostParticipant.color,
            participants: this.getParticipants().length
          };
          res.writeHead(200, {
            "Content-Type": "application/json",
            "Cache-Control": "no-store"
          });
          res.end(JSON.stringify(payload));
          return;
        }
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end(`VibeTogether Live Server (${this.workspaceName})
`);
      });
      const wss = new import_websocket_server.default({ server });
      wss.on("connection", (ws) => {
        this.handleConnection(ws);
      });
      server.on("error", (err) => {
        reject(err);
      });
      server.listen(preferredPort, "0.0.0.0", () => {
        const addr = server.address();
        this.port = typeof addr === "object" && addr ? addr.port : preferredPort;
        this.httpServer = server;
        this.wss = wss;
        this.heartbeatTimer = setInterval(() => {
          this.broadcast({ type: "ping", ts: Date.now() });
        }, 1e4);
        this.callbacks.onLog(`Host server started on port ${this.port}`);
        this.callbacks.onParticipantsChanged(this.getParticipants());
        resolve2(this.port);
      });
    });
  }
  stop() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const [ws] of this.clients) {
      try {
        ws.close(1e3, "Host ended session");
      } catch {
      }
    }
    this.clients.clear();
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
    if (this.httpServer) {
      this.httpServer.close();
      this.httpServer = null;
    }
    this.docStates.clear();
  }
  getParticipants() {
    return [this.hostParticipant, ...Array.from(this.clients.values())];
  }
  getInviteLinks() {
    const interfaces = os.networkInterfaces();
    const lan = [];
    for (const iface of Object.values(interfaces)) {
      if (!iface) continue;
      for (const info of iface) {
        if (info.family === "IPv4" && !info.internal) {
          lan.push(`ws://${info.address}:${this.port}?token=${this.token}`);
        }
      }
    }
    return {
      local: `ws://127.0.0.1:${this.port}?token=${this.token}`,
      lan
    };
  }
  getCompanionWsUrls() {
    const interfaces = os.networkInterfaces();
    const urls = [];
    for (const iface of Object.values(interfaces)) {
      if (!iface) continue;
      for (const info of iface) {
        if (info.family === "IPv4" && !info.internal) {
          urls.push(`ws://${info.address}:${this.port}`);
        }
      }
    }
    urls.push(`ws://127.0.0.1:${this.port}`);
    return urls;
  }
  makeParticipantCompanion(participantId, companionId) {
    for (const [ws, p] of this.clients) {
      if (p.id === participantId) {
        const cid = companionId || p.companionId || crypto.randomBytes(6).toString("hex");
        p.companionId = cid;
        p.isCompanion = true;
        this.companionIds.add(cid);
        const invite = {
          companionId: cid,
          sessionId: this.sessionId,
          workspaceName: this.workspaceName,
          hostName: this.hostParticipant.name,
          hostColor: this.hostParticipant.color,
          wsUrls: this.getCompanionWsUrls(),
          token: this.token,
          port: this.port
        };
        this.send(ws, { type: "companion_invite", invite });
        this.broadcastParticipants();
        this.emitSystemNotice(`${p.name} was added as a Companion for "${this.workspaceName}"`);
        this.callbacks.onLog(`Added ${p.name} as a Companion (${cid})`);
        return { invite, participant: { ...p } };
      }
    }
    return null;
  }
  revokeCompanion(companionId) {
    this.companionIds.delete(companionId);
    let changed = false;
    for (const [, p] of this.clients) {
      if (p.companionId === companionId) {
        p.isCompanion = false;
        changed = true;
      }
    }
    if (changed) {
      this.broadcastParticipants();
    }
  }
  setReadOnly(readOnly) {
    this.readOnly = readOnly;
    this.broadcast({ type: "set_readonly", readOnly });
    const label = readOnly ? "Read-Only" : "Read-Write";
    this.emitSystemNotice(`Host switched session to ${label}`);
    this.callbacks.onLog(`Guest mode set to ${label}`);
  }
  setParticipantFreeHand(participantId, canFreeHand) {
    for (const [, p] of this.clients) {
      if (p.id === participantId) {
        p.canFreeHand = canFreeHand;
        this.broadcastParticipants();
        this.callbacks.onLog(
          `${p.name} Free Hand ${canFreeHand ? "enabled" : "locked to host"}`
        );
        break;
      }
    }
  }
  kickParticipant(participantId) {
    for (const [ws, p] of this.clients) {
      if (p.id === participantId) {
        this.send(ws, { type: "kick", reason: "Removed by host" });
        ws.close(4001, "Kicked by host");
        this.clients.delete(ws);
        this.broadcastParticipants();
        this.emitSystemNotice(`${p.name} was removed by the host`);
        this.callbacks.onLog(`Removed ${p.name}`);
        break;
      }
    }
  }
  emitSystemNotice(text) {
    const msg = {
      id: crypto.randomBytes(6).toString("hex"),
      senderId: "system",
      senderName: "System",
      color: "#888888",
      text,
      timestamp: Date.now(),
      kind: "system"
    };
    this.callbacks.onChatMessage(msg);
    this.broadcast({ type: "chat", ...msg });
  }
  sendHostChat(text, codeRef) {
    const msg = {
      id: crypto.randomBytes(6).toString("hex"),
      senderId: this.hostParticipant.id,
      senderName: this.hostParticipant.name,
      color: this.hostParticipant.color,
      text,
      timestamp: Date.now(),
      kind: "chat",
      ...codeRef ? { codeRef } : {}
    };
    this.callbacks.onChatMessage(msg);
    this.broadcast({ type: "chat", ...msg });
  }
  broadcastHostDocChange(relPath, edits) {
    const state = this.getOrCreateDocState(relPath);
    state.version += 1;
    state.history.push({ version: state.version, edits });
    if (state.history.length > 200) {
      state.history.shift();
    }
    if (state.buffer !== null) {
      state.buffer = applyEditsToText(state.buffer, edits);
    }
    this.broadcast({
      type: "doc_change",
      path: relPath,
      senderId: this.hostParticipant.id,
      baseVersion: state.version - 1,
      version: state.version,
      edits
    });
    return state.version;
  }
  broadcastHostCursor(relPath, selections) {
    this.hostParticipant.activeFile = relPath;
    this.hostParticipant.selections = selections;
    this.broadcast({
      type: "cursor_update",
      participantId: this.hostParticipant.id,
      path: relPath,
      selections
    });
  }
  broadcastFsEvents(changes) {
    if (changes.length === 0) return;
    this.broadcast({ type: "fs_event", changes });
  }
  getDocVersion(relPath) {
    return this.getOrCreateDocState(relPath).version;
  }
  getOrCreateDocState(relPath) {
    let state = this.docStates.get(relPath);
    if (!state) {
      state = { version: 1, history: [], buffer: null };
      this.docStates.set(relPath, state);
    }
    return state;
  }
  handleConnection(ws) {
    let authenticated = false;
    const authTimeout = setTimeout(() => {
      if (!authenticated) {
        this.send(ws, { type: "error", message: "Authentication timeout" });
        ws.close(4e3, "Auth timeout");
      }
    }, 1e4);
    ws.on("message", async (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString("utf8"));
      } catch {
        return;
      }
      if (!authenticated) {
        if (msg.type !== "hello") {
          this.send(ws, { type: "error", message: "Expected hello handshake" });
          ws.close(4002, "Invalid handshake");
          return;
        }
        if (msg.token !== this.token) {
          this.send(ws, { type: "error", message: "Invalid session token" });
          ws.close(4003, "Invalid token");
          return;
        }
        authenticated = true;
        clearTimeout(authTimeout);
        const idx = this.clients.size + 1;
        const customColor = msg.color && /^#[0-9a-fA-F]{6}$/.test(msg.color) ? msg.color : PARTICIPANT_COLORS[idx % PARTICIPANT_COLORS.length];
        const incomingCompanionId = typeof msg.companionId === "string" && msg.companionId.trim() ? msg.companionId.trim() : void 0;
        const isKnownCompanion = Boolean(
          incomingCompanionId && this.companionIds.has(incomingCompanionId)
        );
        const participant2 = {
          id: crypto.randomBytes(5).toString("hex"),
          name: msg.name?.trim() || `Guest ${idx}`,
          color: customColor,
          isHost: false,
          canFreeHand: true,
          activeFile: null,
          selections: [],
          ...incomingCompanionId ? { companionId: incomingCompanionId } : {},
          ...isKnownCompanion ? { isCompanion: true } : {}
        };
        this.clients.set(ws, participant2);
        this.send(ws, {
          type: "welcome",
          participantId: participant2.id,
          sessionId: this.sessionId,
          workspaceName: this.workspaceName,
          readOnly: this.readOnly,
          participants: this.getParticipants()
        });
        this.send(ws, { type: "ping", ts: Date.now() });
        this.broadcastParticipants();
        this.emitSystemNotice(`${participant2.name} joined the session`);
        this.callbacks.onLog(`${participant2.name} joined the session`);
        return;
      }
      const participant = this.clients.get(ws);
      if (!participant) return;
      await this.handleMessage(ws, participant, msg);
    });
    ws.on("close", () => {
      clearTimeout(authTimeout);
      const participant = this.clients.get(ws);
      if (participant) {
        this.clients.delete(ws);
        this.broadcastParticipants();
        this.callbacks.onRemoteCursor(participant.id, null, []);
        this.emitSystemNotice(`${participant.name} left the session`);
        this.callbacks.onLog(`${participant.name} left the session`);
      }
    });
  }
  async handleMessage(ws, participant, msg) {
    switch (msg.type) {
      case "ping":
        this.send(ws, { type: "pong", ts: msg.ts });
        break;
      case "pong": {
        if (typeof msg.ts === "number") {
          const rtt = Math.max(0, Date.now() - msg.ts);
          const prev = participant.latencyMs;
          participant.latencyMs = rtt;
          if (prev === void 0 || Math.abs(rtt - prev) >= 5) {
            this.broadcastParticipants();
          }
        }
        break;
      }
      case "fs_req":
        await this.handleFsReq(ws, msg);
        break;
      case "doc_open": {
        const state = this.getOrCreateDocState(msg.path);
        const text = await this.callbacks.onReadDocumentText(msg.path) ?? state.buffer;
        if (text !== null) {
          state.buffer = text;
          this.send(ws, {
            type: "doc_snapshot",
            path: msg.path,
            version: state.version,
            text
          });
        }
        break;
      }
      case "doc_change": {
        if (this.readOnly) {
          const state2 = this.getOrCreateDocState(msg.path);
          const text = await this.callbacks.onReadDocumentText(msg.path);
          if (text !== null) {
            this.send(ws, {
              type: "doc_snapshot",
              path: msg.path,
              version: state2.version,
              text
            });
          }
          return;
        }
        const state = this.getOrCreateDocState(msg.path);
        let edits = msg.edits;
        if (msg.baseVersion < state.version) {
          const missed = state.history.filter((h) => h.version > msg.baseVersion);
          if (missed.length === 0 && state.history.length > 0) {
            const text = await this.callbacks.onReadDocumentText(msg.path);
            if (text !== null) {
              this.send(ws, {
                type: "doc_snapshot",
                path: msg.path,
                version: state.version,
                text
              });
            }
            return;
          }
          const concurrentEdits = missed.flatMap((h) => h.edits);
          edits = transformEdits(edits, concurrentEdits, false);
        }
        state.version += 1;
        state.history.push({ version: state.version, edits });
        if (state.history.length > 200) {
          state.history.shift();
        }
        if (state.buffer === null) {
          state.buffer = await this.callbacks.onReadDocumentText(msg.path);
        }
        if (state.buffer !== null) {
          state.buffer = applyEditsToText(state.buffer, edits);
        }
        this.callbacks.onRemoteDocChange(msg.path, state.version, edits);
        this.broadcast(
          {
            type: "doc_change",
            path: msg.path,
            senderId: participant.id,
            baseVersion: state.version - 1,
            version: state.version,
            edits
          },
          ws
        );
        break;
      }
      case "doc_save": {
        if (!this.readOnly) {
          await this.callbacks.onSaveDocument(msg.path);
        }
        break;
      }
      case "cursor_update": {
        participant.activeFile = msg.path;
        participant.selections = msg.selections;
        this.callbacks.onRemoteCursor(participant.id, msg.path, msg.selections);
        this.broadcast(
          {
            type: "cursor_update",
            participantId: participant.id,
            path: msg.path,
            selections: msg.selections
          },
          ws
        );
        break;
      }
      case "chat": {
        const sanitizedRef = msg.codeRef && typeof msg.codeRef.path === "string" && typeof msg.codeRef.startLine === "number" && typeof msg.codeRef.endLine === "number" ? {
          path: msg.codeRef.path,
          startLine: Math.max(1, Math.floor(msg.codeRef.startLine)),
          endLine: Math.max(1, Math.floor(msg.codeRef.endLine)),
          ...typeof msg.codeRef.snippet === "string" ? { snippet: msg.codeRef.snippet.slice(0, 400) } : {}
        } : void 0;
        const chatMsg = {
          id: msg.id || crypto.randomBytes(6).toString("hex"),
          senderId: participant.id,
          senderName: participant.name,
          color: participant.color,
          text: msg.text,
          timestamp: Date.now(),
          kind: "chat",
          ...sanitizedRef ? { codeRef: sanitizedRef } : {}
        };
        this.callbacks.onChatMessage(chatMsg);
        this.broadcast({ type: "chat", ...chatMsg });
        break;
      }
    }
  }
  resolveSafePath(relPath) {
    const clean = relPath.replace(/^\/+/, "");
    const resolved = path.resolve(this.workspaceRoot, clean);
    const rootResolved = path.resolve(this.workspaceRoot);
    if (resolved !== rootResolved && !resolved.startsWith(rootResolved + path.sep)) {
      throw new Error("Access denied: path outside workspace");
    }
    return resolved;
  }
  async handleFsReq(ws, req) {
    try {
      const target = this.resolveSafePath(req.path);
      switch (req.op) {
        case "stat": {
          const st = await fs.promises.stat(target);
          const type = st.isDirectory() ? 2 : st.isFile() ? 1 : 64;
          this.send(ws, {
            type: "fs_res",
            reqId: req.reqId,
            ok: true,
            stat: {
              type,
              ctime: Math.floor(st.ctimeMs),
              mtime: Math.floor(st.mtimeMs),
              size: st.size
            }
          });
          break;
        }
        case "readdir": {
          const dirents = await fs.promises.readdir(target, { withFileTypes: true });
          const entries = dirents.filter((d) => d.name !== ".git" && d.name !== "node_modules").map((d) => [d.name, d.isDirectory() ? 2 : d.isFile() ? 1 : 64]);
          this.send(ws, {
            type: "fs_res",
            reqId: req.reqId,
            ok: true,
            entries
          });
          break;
        }
        case "readfile": {
          const buf = await fs.promises.readFile(target);
          this.send(ws, {
            type: "fs_res",
            reqId: req.reqId,
            ok: true,
            dataBase64: buf.toString("base64")
          });
          break;
        }
        case "writefile": {
          if (this.readOnly) {
            throw new Error("Session is read-only");
          }
          await fs.promises.mkdir(path.dirname(target), { recursive: true });
          const buf = Buffer.from(req.dataBase64 || "", "base64");
          await fs.promises.writeFile(target, buf);
          this.send(ws, { type: "fs_res", reqId: req.reqId, ok: true });
          this.broadcastFsEvents([{ type: 1, path: req.path }]);
          break;
        }
        case "mkdir": {
          if (this.readOnly) {
            throw new Error("Session is read-only");
          }
          await fs.promises.mkdir(target, { recursive: true });
          this.send(ws, { type: "fs_res", reqId: req.reqId, ok: true });
          this.broadcastFsEvents([{ type: 2, path: req.path }]);
          break;
        }
        case "delete": {
          if (this.readOnly) {
            throw new Error("Session is read-only");
          }
          await fs.promises.rm(target, { recursive: !!req.recursive, force: true });
          this.send(ws, { type: "fs_res", reqId: req.reqId, ok: true });
          this.broadcastFsEvents([{ type: 3, path: req.path }]);
          break;
        }
        case "rename": {
          if (this.readOnly) {
            throw new Error("Session is read-only");
          }
          if (!req.targetPath) throw new Error("Missing targetPath");
          const dest = this.resolveSafePath(req.targetPath);
          await fs.promises.mkdir(path.dirname(dest), { recursive: true });
          await fs.promises.rename(target, dest);
          this.send(ws, { type: "fs_res", reqId: req.reqId, ok: true });
          this.broadcastFsEvents([
            { type: 3, path: req.path },
            { type: 2, path: req.targetPath }
          ]);
          break;
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.send(ws, {
        type: "fs_res",
        reqId: req.reqId,
        ok: false,
        error: message
      });
    }
  }
  broadcastParticipants() {
    const participants = this.getParticipants();
    this.callbacks.onParticipantsChanged(participants);
    this.broadcast({ type: "participants_sync", participants });
  }
  send(ws, msg) {
    if (ws.readyState === import_websocket.default.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }
  broadcast(msg, exclude) {
    const payload = JSON.stringify(msg);
    for (const [ws] of this.clients) {
      if (ws !== exclude && ws.readyState === import_websocket.default.OPEN) {
        ws.send(payload);
      }
    }
  }
};

// src/guestClient.ts
var crypto2 = __toESM(require("crypto"));
var dns = __toESM(require("dns"));
var RECONNECT_DELAYS_MS = [1e3, 2e3, 4e3, 8e3, 15e3, 15e3];
var GuestClient = class {
  constructor(callbacks) {
    this.callbacks = callbacks;
  }
  ws = null;
  pendingFs = /* @__PURE__ */ new Map();
  docVersions = /* @__PURE__ */ new Map();
  heartbeatTimer = null;
  reconnectTimer = null;
  reconnectAttempt = 0;
  manualDisconnect = false;
  hasConnectedOnce = false;
  lastInviteUrl = "";
  lastDisplayName = "";
  lastColor;
  lastCompanionId;
  participantId = "";
  sessionId = "";
  workspaceName = "";
  readOnly = false;
  participants = [];
  latencyMs = null;
  async connect(inviteUrl, displayName, color, isReconnect = false, companionId) {
    const parsed = parseInviteUrl(inviteUrl);
    if (!parsed) {
      throw new Error(
        "Invalid invite link. Expected format: ws://host:port?token=..."
      );
    }
    this.lastInviteUrl = inviteUrl;
    this.lastDisplayName = displayName;
    this.lastColor = color;
    if (companionId !== void 0) {
      this.lastCompanionId = companionId;
    }
    if (!isReconnect) {
      this.manualDisconnect = false;
      this.reconnectAttempt = 0;
    }
    return new Promise((resolve2, reject) => {
      let settled = false;
      const ws = new import_websocket.default(parsed.wsUrl, {
        lookup: resilientLookup
      });
      this.ws = ws;
      ws.on("open", () => {
        this.send({
          type: "hello",
          token: parsed.token,
          name: displayName,
          color,
          ...this.lastCompanionId ? { companionId: this.lastCompanionId } : {}
        });
        this.heartbeatTimer = setInterval(() => {
          this.send({ type: "ping", ts: Date.now() });
        }, 1e4);
      });
      ws.on("message", (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw.toString("utf8"));
        } catch {
          return;
        }
        if (msg.type === "welcome") {
          const wasReconnect = this.hasConnectedOnce;
          this.hasConnectedOnce = true;
          this.reconnectAttempt = 0;
          this.participantId = msg.participantId;
          this.sessionId = msg.sessionId;
          this.workspaceName = msg.workspaceName;
          this.readOnly = msg.readOnly;
          this.participants = msg.participants;
          this.send({ type: "ping", ts: Date.now() });
          if (!settled) {
            settled = true;
            resolve2();
          }
          const info = {
            participantId: msg.participantId,
            sessionId: msg.sessionId,
            workspaceName: msg.workspaceName,
            readOnly: msg.readOnly,
            participants: msg.participants
          };
          if (wasReconnect && this.callbacks.onReconnected) {
            this.callbacks.onReconnected(info);
          } else {
            this.callbacks.onConnected(info);
          }
          return;
        }
        if (msg.type === "error" && !settled) {
          settled = true;
          reject(new Error(msg.message));
          ws.close();
          return;
        }
        this.handleMessage(msg);
      });
      ws.on("error", (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      });
      ws.on("close", (_code, reason) => {
        this.cleanupSocket();
        const reasonText = reason?.toString() || "Connection closed";
        if (!settled) {
          settled = true;
          reject(new Error(reasonText));
        } else if (this.hasConnectedOnce && !this.manualDisconnect) {
          this.scheduleReconnect(reasonText);
        } else if (this.hasConnectedOnce) {
          this.callbacks.onDisconnected(reasonText);
        }
      });
    });
  }
  scheduleReconnect(reasonText) {
    if (this.manualDisconnect) return;
    const maxAttempts = RECONNECT_DELAYS_MS.length;
    if (this.reconnectAttempt >= maxAttempts) {
      this.callbacks.onDisconnected(
        `${reasonText} (failed to reconnect after ${maxAttempts} attempts)`
      );
      return;
    }
    const delayMs = RECONNECT_DELAYS_MS[this.reconnectAttempt];
    this.reconnectAttempt += 1;
    this.callbacks.onLog(
      `Connection lost (${reasonText}). Reconnecting in ${Math.round(delayMs / 1e3)}s (attempt ${this.reconnectAttempt}/${maxAttempts})...`
    );
    this.callbacks.onReconnecting?.(this.reconnectAttempt, maxAttempts, delayMs);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.manualDisconnect) return;
      void this.connect(
        this.lastInviteUrl,
        this.lastDisplayName,
        this.lastColor,
        true
      ).catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        this.scheduleReconnect(msg);
      });
    }, delayMs);
  }
  disconnect() {
    this.manualDisconnect = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close(1e3, "Guest left session");
    }
    this.cleanupSocket();
  }
  cleanupSocket() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const [reqId, pending] of this.pendingFs) {
      clearTimeout(pending.timer);
      pending.reject(new Error("Disconnected"));
      this.pendingFs.delete(reqId);
    }
    this.ws = null;
  }
  async fsRequest(op, relPath, extra) {
    if (!this.ws || this.ws.readyState !== import_websocket.default.OPEN) {
      throw new Error("Not connected to host");
    }
    const reqId = crypto2.randomBytes(6).toString("hex");
    return new Promise((resolve2, reject) => {
      const timer = setTimeout(() => {
        this.pendingFs.delete(reqId);
        reject(new Error(`Filesystem request timed out (${op} ${relPath})`));
      }, 15e3);
      this.pendingFs.set(reqId, { resolve: resolve2, reject, timer });
      this.send({
        type: "fs_req",
        reqId,
        op,
        path: relPath,
        ...extra
      });
    });
  }
  async stat(relPath) {
    const res = await this.fsRequest("stat", relPath);
    if (!res.ok || !res.stat) throw new Error(res.error || "stat failed");
    return res.stat;
  }
  async readdir(relPath) {
    const res = await this.fsRequest("readdir", relPath);
    if (!res.ok || !res.entries) throw new Error(res.error || "readdir failed");
    return res.entries;
  }
  async readfile(relPath) {
    const res = await this.fsRequest("readfile", relPath);
    if (!res.ok) throw new Error(res.error || "readfile failed");
    return Buffer.from(res.dataBase64 || "", "base64");
  }
  async writefile(relPath, content) {
    const res = await this.fsRequest("writefile", relPath, {
      dataBase64: Buffer.from(content).toString("base64")
    });
    if (!res.ok) throw new Error(res.error || "writefile failed");
  }
  async mkdir(relPath) {
    const res = await this.fsRequest("mkdir", relPath);
    if (!res.ok) throw new Error(res.error || "mkdir failed");
  }
  async delete(relPath, recursive) {
    const res = await this.fsRequest("delete", relPath, { recursive });
    if (!res.ok) throw new Error(res.error || "delete failed");
  }
  async rename(oldPath, newPath) {
    const res = await this.fsRequest("rename", oldPath, { targetPath: newPath });
    if (!res.ok) throw new Error(res.error || "rename failed");
  }
  openDoc(relPath) {
    this.send({ type: "doc_open", path: relPath });
  }
  sendDocChange(relPath, edits) {
    const baseVersion = this.docVersions.get(relPath) ?? 1;
    this.send({
      type: "doc_change",
      path: relPath,
      senderId: this.participantId,
      baseVersion,
      edits
    });
  }
  sendDocSave(relPath) {
    this.send({ type: "doc_save", path: relPath });
  }
  sendCursor(relPath, selections) {
    this.send({
      type: "cursor_update",
      participantId: this.participantId,
      path: relPath,
      selections
    });
  }
  sendChat(text, codeRef) {
    const me = this.participants.find((p) => p.id === this.participantId);
    this.send({
      type: "chat",
      id: crypto2.randomBytes(6).toString("hex"),
      senderId: this.participantId,
      senderName: me?.name || "Guest",
      color: me?.color || "#61AFEF",
      text,
      timestamp: Date.now(),
      kind: "chat",
      ...codeRef ? { codeRef } : {}
    });
  }
  handleMessage(msg) {
    switch (msg.type) {
      case "ping":
        this.send({ type: "pong", ts: msg.ts });
        break;
      case "pong":
        if (typeof msg.ts === "number") {
          this.latencyMs = Math.max(0, Date.now() - msg.ts);
          this.callbacks.onLatencyChanged?.(this.latencyMs);
        }
        break;
      case "fs_res": {
        const pending = this.pendingFs.get(msg.reqId);
        if (pending) {
          clearTimeout(pending.timer);
          this.pendingFs.delete(msg.reqId);
          pending.resolve(msg);
        }
        break;
      }
      case "fs_event":
        this.callbacks.onFsEvents(msg.changes);
        break;
      case "participants_sync":
        this.participants = msg.participants;
        this.callbacks.onParticipantsChanged(msg.participants);
        break;
      case "set_readonly":
        this.readOnly = msg.readOnly;
        this.callbacks.onReadOnlyChanged(msg.readOnly);
        break;
      case "kick":
        this.manualDisconnect = true;
        this.callbacks.onLog(msg.reason || "You were removed by the host");
        this.disconnect();
        break;
      case "doc_snapshot":
        this.docVersions.set(msg.path, msg.version);
        this.callbacks.onDocSnapshot(msg.path, msg.version, msg.text);
        break;
      case "doc_change":
        if (msg.version !== void 0) {
          this.docVersions.set(msg.path, msg.version);
        }
        if (msg.senderId !== this.participantId) {
          this.callbacks.onRemoteDocChange(
            msg.path,
            msg.version ?? (this.docVersions.get(msg.path) ?? 1),
            msg.edits
          );
        }
        break;
      case "cursor_update":
        if (msg.participantId !== this.participantId) {
          const p = this.participants.find((x) => x.id === msg.participantId);
          if (p) {
            p.activeFile = msg.path;
            p.selections = msg.selections;
          }
          this.callbacks.onRemoteCursor(
            msg.participantId,
            msg.path,
            msg.selections
          );
        }
        break;
      case "chat":
        this.callbacks.onChatMessage({
          id: msg.id,
          senderId: msg.senderId,
          senderName: msg.senderName,
          color: msg.color,
          text: msg.text,
          timestamp: msg.timestamp,
          kind: msg.kind,
          codeRef: msg.codeRef
        });
        break;
      case "companion_invite":
        this.callbacks.onCompanionInvite?.(msg.invite);
        break;
    }
  }
  send(msg) {
    if (this.ws && this.ws.readyState === import_websocket.default.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }
};
function resilientLookup(hostname, options, callback) {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(hostname)) {
    if (options.all) callback(null, [{ address: hostname, family: 4 }]);
    else callback(null, hostname, 4);
    return;
  }
  dns.lookup(hostname, { ...options, family: 4 }, (err4, addr4, fam4) => {
    if (!err4 && addr4) {
      callback(null, addr4, fam4);
      return;
    }
    const resolver = new dns.Resolver();
    resolver.setServers(["1.1.1.1", "8.8.8.8"]);
    resolver.resolve4(hostname, (rErr, addresses) => {
      if (!rErr && addresses && addresses.length > 0) {
        if (options.all) {
          callback(
            null,
            addresses.map((address) => ({ address, family: 4 }))
          );
        } else {
          callback(null, addresses[0], 4);
        }
        return;
      }
      dns.lookup(hostname, options, callback);
    });
  });
}
function parseInviteUrl(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let normalized = trimmed;
  if (!/^wss?:\/\//i.test(normalized)) {
    normalized = `ws://${normalized}`;
  }
  try {
    const url = new URL(normalized);
    const token = url.searchParams.get("token") || "";
    if (!token || !url.hostname) return null;
    url.searchParams.delete("token");
    return {
      wsUrl: url.toString(),
      token
    };
  } catch {
    return null;
  }
}

// src/pairFsProvider.ts
var vscode = __toESM(require("vscode"));
var PAIR_FS_SCHEME = "pairfs";
function uriToRelPath(uri) {
  return uri.path.replace(/^\/+/, "");
}
function relPathToPairUri(relPath) {
  const clean = relPath.replace(/^\/+/, "");
  return vscode.Uri.from({
    scheme: PAIR_FS_SCHEME,
    path: `/${clean}`
  });
}
var PairFileSystemProvider = class {
  _onDidChangeFile = new vscode.EventEmitter();
  onDidChangeFile = this._onDidChangeFile.event;
  client = null;
  setClient(client) {
    this.client = client;
  }
  emitRemoteChanges(changes) {
    const events = changes.map((c) => {
      let type = vscode.FileChangeType.Changed;
      if (c.type === 2) type = vscode.FileChangeType.Created;
      else if (c.type === 3) type = vscode.FileChangeType.Deleted;
      return {
        type,
        uri: relPathToPairUri(c.path)
      };
    });
    if (events.length > 0) {
      this._onDidChangeFile.fire(events);
    }
  }
  watch() {
    return new vscode.Disposable(() => {
    });
  }
  async stat(uri) {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(uri);
    }
    const relPath = uriToRelPath(uri);
    try {
      const st = await this.client.stat(relPath);
      return {
        type: st.type,
        ctime: st.ctime,
        mtime: st.mtime,
        size: st.size
      };
    } catch {
      throw vscode.FileSystemError.FileNotFound(uri);
    }
  }
  async readDirectory(uri) {
    if (!this.client) {
      return [];
    }
    const relPath = uriToRelPath(uri);
    try {
      const entries = await this.client.readdir(relPath);
      return entries.map(([name, t]) => [name, t]);
    } catch {
      throw vscode.FileSystemError.FileNotFound(uri);
    }
  }
  async createDirectory(uri) {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(uri);
    }
    await this.client.mkdir(uriToRelPath(uri));
    this._onDidChangeFile.fire([
      { type: vscode.FileChangeType.Created, uri }
    ]);
  }
  async readFile(uri) {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(uri);
    }
    try {
      return await this.client.readfile(uriToRelPath(uri));
    } catch {
      throw vscode.FileSystemError.FileNotFound(uri);
    }
  }
  async writeFile(uri, content, _options) {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(uri);
    }
    if (this.client.readOnly) {
      throw vscode.FileSystemError.NoPermissions(
        "Session is in read-only mode"
      );
    }
    await this.client.writefile(uriToRelPath(uri), content);
    this._onDidChangeFile.fire([
      { type: vscode.FileChangeType.Changed, uri }
    ]);
  }
  async delete(uri, options) {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(uri);
    }
    if (this.client.readOnly) {
      throw vscode.FileSystemError.NoPermissions(
        "Session is in read-only mode"
      );
    }
    await this.client.delete(uriToRelPath(uri), options.recursive);
    this._onDidChangeFile.fire([
      { type: vscode.FileChangeType.Deleted, uri }
    ]);
  }
  async rename(oldUri, newUri, _options) {
    if (!this.client) {
      throw vscode.FileSystemError.Unavailable(oldUri);
    }
    if (this.client.readOnly) {
      throw vscode.FileSystemError.NoPermissions(
        "Session is in read-only mode"
      );
    }
    await this.client.rename(uriToRelPath(oldUri), uriToRelPath(newUri));
    this._onDidChangeFile.fire([
      { type: vscode.FileChangeType.Deleted, uri: oldUri },
      { type: vscode.FileChangeType.Created, uri: newUri }
    ]);
  }
};

// src/editorSync.ts
var path2 = __toESM(require("path"));
var vscode2 = __toESM(require("vscode"));
var EditorSyncManager = class {
  suppressingUris = /* @__PURE__ */ new Set();
  disposables = [];
  mode = "none";
  workspaceRoot = "";
  liveKeystrokeSync = true;
  onLocalDocChangeCb;
  onGuestOpenDocCb;
  onGuestSaveDocCb;
  constructor() {
    this.disposables.push(
      vscode2.workspace.onDidChangeTextDocument((e) => {
        if (this.mode === "none" || !this.liveKeystrokeSync || e.contentChanges.length === 0) return;
        const uriStr = e.document.uri.toString();
        if (this.suppressingUris.has(uriStr)) return;
        const relPath = this.toRelPath(e.document.uri);
        if (!relPath) return;
        const edits = e.contentChanges.map((c) => ({
          offset: c.rangeOffset,
          length: c.rangeLength,
          text: c.text
        }));
        this.onLocalDocChangeCb?.(relPath, edits);
      }),
      vscode2.workspace.onDidOpenTextDocument((doc) => {
        if (this.mode !== "guest") return;
        if (doc.uri.scheme !== PAIR_FS_SCHEME) return;
        const relPath = uriToRelPath(doc.uri);
        if (relPath) {
          this.onGuestOpenDocCb?.(relPath);
        }
      }),
      vscode2.workspace.onDidSaveTextDocument((doc) => {
        if (this.mode !== "guest") return;
        if (doc.uri.scheme !== PAIR_FS_SCHEME) return;
        const relPath = uriToRelPath(doc.uri);
        if (relPath) {
          this.onGuestSaveDocCb?.(relPath);
        }
      })
    );
  }
  setHostMode(workspaceRoot, onLocalDocChange) {
    this.mode = "host";
    this.workspaceRoot = workspaceRoot;
    this.onLocalDocChangeCb = onLocalDocChange;
  }
  setGuestMode(onLocalDocChange, onGuestOpenDoc, onGuestSaveDoc) {
    this.mode = "guest";
    this.onLocalDocChangeCb = onLocalDocChange;
    this.onGuestOpenDocCb = onGuestOpenDoc;
    this.onGuestSaveDocCb = onGuestSaveDoc;
  }
  setLiveKeystrokeSync(enabled) {
    this.liveKeystrokeSync = enabled;
  }
  isLiveKeystrokeSync() {
    return this.liveKeystrokeSync;
  }
  clearMode() {
    this.mode = "none";
    this.workspaceRoot = "";
    this.onLocalDocChangeCb = void 0;
    this.onGuestOpenDocCb = void 0;
    this.onGuestSaveDocCb = void 0;
    this.suppressingUris.clear();
  }
  toRelPath(uri) {
    if (this.mode === "guest") {
      if (uri.scheme !== PAIR_FS_SCHEME) return null;
      return uriToRelPath(uri);
    }
    if (this.mode === "host") {
      if (uri.scheme !== "file") return null;
      const rel = path2.relative(this.workspaceRoot, uri.fsPath);
      if (!rel || rel.startsWith("..") || path2.isAbsolute(rel)) return null;
      return rel.split(path2.sep).join("/");
    }
    return null;
  }
  toUri(relPath) {
    if (this.mode === "guest") {
      return relPathToPairUri(relPath);
    }
    return vscode2.Uri.file(path2.join(this.workspaceRoot, relPath));
  }
  async readHostDocumentText(relPath) {
    const uri = this.toUri(relPath);
    const openDoc = vscode2.workspace.textDocuments.find(
      (d) => d.uri.toString() === uri.toString()
    );
    if (openDoc) {
      return openDoc.getText();
    }
    try {
      const bytes = await vscode2.workspace.fs.readFile(uri);
      return Buffer.from(bytes).toString("utf8");
    } catch {
      return null;
    }
  }
  async saveHostDocument(relPath) {
    const uri = this.toUri(relPath);
    const openDoc = vscode2.workspace.textDocuments.find(
      (d) => d.uri.toString() === uri.toString()
    );
    if (openDoc && openDoc.isDirty) {
      await openDoc.save();
    }
  }
  async applyRemoteEdits(relPath, edits) {
    if (edits.length === 0) return;
    const uri = this.toUri(relPath);
    const doc = vscode2.workspace.textDocuments.find(
      (d) => d.uri.toString() === uri.toString()
    );
    if (!doc) return;
    const uriStr = uri.toString();
    this.suppressingUris.add(uriStr);
    try {
      for (const edit of edits) {
        const wsEdit = new vscode2.WorkspaceEdit();
        const start = doc.positionAt(
          Math.max(0, Math.min(edit.offset, doc.getText().length))
        );
        const end = doc.positionAt(
          Math.max(0, Math.min(edit.offset + edit.length, doc.getText().length))
        );
        wsEdit.replace(uri, new vscode2.Range(start, end), edit.text);
        await vscode2.workspace.applyEdit(wsEdit);
      }
    } finally {
      this.suppressingUris.delete(uriStr);
    }
  }
  async applySnapshot(relPath, text) {
    const uri = this.toUri(relPath);
    const doc = vscode2.workspace.textDocuments.find(
      (d) => d.uri.toString() === uri.toString()
    );
    if (!doc) return;
    if (doc.getText() === text) return;
    const uriStr = uri.toString();
    this.suppressingUris.add(uriStr);
    try {
      const fullRange = new vscode2.Range(
        doc.positionAt(0),
        doc.positionAt(doc.getText().length)
      );
      const wsEdit = new vscode2.WorkspaceEdit();
      wsEdit.replace(uri, fullRange, text);
      await vscode2.workspace.applyEdit(wsEdit);
    } finally {
      this.suppressingUris.delete(uriStr);
    }
  }
  dispose() {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
};

// src/cursorManager.ts
var vscode3 = __toESM(require("vscode"));
var CursorManager = class {
  constructor(editorSync) {
    this.editorSync = editorSync;
    this.disposables.push(
      vscode3.window.onDidChangeTextEditorSelection((e) => {
        this.emitLocalCursor(e.textEditor);
      }),
      vscode3.window.onDidChangeActiveTextEditor((editor) => {
        if (editor) {
          if (!this.isProgrammaticReveal && this.followingId && this.freeHandAllowed) {
            const followedState = this.remoteStates.get(this.followingId);
            const activeRel = this.editorSync.toRelPath(editor.document.uri);
            if (activeRel && followedState?.path && activeRel !== followedState.path) {
              this.followingId = null;
              this.onFollowChangedCb?.(null);
            }
          }
          this.emitLocalCursor(editor);
          this.renderAllInEditor(editor);
        } else {
          this.onLocalCursorCb?.(null, []);
        }
      })
    );
  }
  decorations = /* @__PURE__ */ new Map();
  remoteStates = /* @__PURE__ */ new Map();
  disposables = [];
  participants = /* @__PURE__ */ new Map();
  followingId = null;
  freeHandAllowed = true;
  isProgrammaticReveal = false;
  onLocalCursorCb;
  onFollowChangedCb;
  start(onLocalCursor, onFollowChanged) {
    this.onLocalCursorCb = onLocalCursor;
    this.onFollowChangedCb = onFollowChanged;
    if (vscode3.window.activeTextEditor) {
      this.emitLocalCursor(vscode3.window.activeTextEditor);
    }
  }
  stop() {
    this.onLocalCursorCb = void 0;
    this.onFollowChangedCb = void 0;
    this.followingId = null;
    this.freeHandAllowed = true;
    this.remoteStates.clear();
    this.participants.clear();
    for (const dec of this.decorations.values()) {
      dec.caret.dispose();
      dec.selection.dispose();
    }
    this.decorations.clear();
  }
  setParticipants(list, selfId) {
    const self = list.find((p) => p.id === selfId);
    if (self) {
      this.setFreeHandAllowed(self.canFreeHand);
    }
    const activeIds = /* @__PURE__ */ new Set();
    for (const p of list) {
      if (p.id === selfId) continue;
      activeIds.add(p.id);
      this.participants.set(p.id, p);
      if (!this.decorations.has(p.id)) {
        this.decorations.set(p.id, this.createDecorationSet(p.name, p.color));
      }
      if (p.activeFile !== void 0) {
        this.remoteStates.set(p.id, {
          path: p.activeFile,
          selections: p.selections || []
        });
      }
    }
    for (const [id, dec] of this.decorations) {
      if (!activeIds.has(id)) {
        dec.caret.dispose();
        dec.selection.dispose();
        this.decorations.delete(id);
        this.remoteStates.delete(id);
        this.participants.delete(id);
        if (this.followingId === id) {
          this.followingId = null;
          this.onFollowChangedCb?.(null);
        }
      }
    }
    this.renderVisibleEditors();
  }
  updateRemoteCursor(participantId, relPath, selections) {
    this.remoteStates.set(participantId, { path: relPath, selections });
    this.renderVisibleEditors();
    if (this.followingId === participantId && relPath) {
      void this.revealFollowedCursor(relPath, selections);
    }
  }
  toggleFollow(participantId) {
    if (!this.freeHandAllowed) {
      this.followingId = "host";
      this.onFollowChangedCb?.(this.followingId);
      return this.followingId;
    }
    if (this.followingId === participantId) {
      this.followingId = null;
    } else {
      this.followingId = participantId;
      const state = this.remoteStates.get(participantId);
      if (state?.path) {
        void this.revealFollowedCursor(state.path, state.selections);
      }
    }
    this.onFollowChangedCb?.(this.followingId);
    return this.followingId;
  }
  getFollowingId() {
    return this.followingId;
  }
  isFreeHandAllowed() {
    return this.freeHandAllowed;
  }
  setFreeHandAllowed(allowed) {
    this.freeHandAllowed = allowed;
    if (!allowed) {
      this.followingId = "host";
      const state = this.remoteStates.get("host");
      if (state?.path) {
        void this.revealFollowedCursor(state.path, state.selections);
      }
      this.onFollowChangedCb?.(this.followingId);
    }
  }
  setFreeHand() {
    if (!this.freeHandAllowed) return;
    if (this.followingId !== null) {
      this.followingId = null;
      this.onFollowChangedCb?.(null);
    }
  }
  async revealFollowedCursor(relPath, selections) {
    this.isProgrammaticReveal = true;
    try {
      const uri = this.editorSync.toUri(relPath);
      const doc = await vscode3.workspace.openTextDocument(uri);
      const editor = await vscode3.window.showTextDocument(doc, {
        preserveFocus: true,
        preview: true
      });
      if (selections.length > 0) {
        const s = selections[0];
        const range = new vscode3.Range(
          new vscode3.Position(s.startLine, s.startCol),
          new vscode3.Position(s.endLine, s.endCol)
        );
        editor.revealRange(
          range,
          vscode3.TextEditorRevealType.InCenterIfOutsideViewport
        );
      }
    } catch {
    } finally {
      this.isProgrammaticReveal = false;
    }
  }
  emitLocalCursor(editor) {
    if (!this.onLocalCursorCb) return;
    const relPath = this.editorSync.toRelPath(editor.document.uri);
    if (!relPath) {
      this.onLocalCursorCb(null, []);
      return;
    }
    const selections = editor.selections.map((sel) => ({
      startLine: sel.start.line,
      startCol: sel.start.character,
      endLine: sel.end.line,
      endCol: sel.end.character
    }));
    this.onLocalCursorCb(relPath, selections);
  }
  renderVisibleEditors() {
    for (const editor of vscode3.window.visibleTextEditors) {
      this.renderAllInEditor(editor);
    }
  }
  renderAllInEditor(editor) {
    const editorRelPath = this.editorSync.toRelPath(editor.document.uri);
    for (const [id, dec] of this.decorations) {
      const state = this.remoteStates.get(id);
      if (!editorRelPath || !state || state.path !== editorRelPath) {
        editor.setDecorations(dec.caret, []);
        editor.setDecorations(dec.selection, []);
        continue;
      }
      const caretRanges = [];
      const selectionRanges = [];
      for (const s of state.selections) {
        const pos = new vscode3.Position(s.endLine, s.endCol);
        caretRanges.push(new vscode3.Range(pos, pos));
        if (s.startLine !== s.endLine || s.startCol !== s.endCol) {
          selectionRanges.push(
            new vscode3.Range(
              new vscode3.Position(s.startLine, s.startCol),
              new vscode3.Position(s.endLine, s.endCol)
            )
          );
        }
      }
      editor.setDecorations(dec.caret, caretRanges);
      editor.setDecorations(dec.selection, selectionRanges);
    }
  }
  createDecorationSet(name, color) {
    const caret = vscode3.window.createTextEditorDecorationType({
      borderWidth: "0 0 0 2px",
      borderStyle: "solid",
      borderColor: color,
      after: {
        contentText: ` ${name} `,
        backgroundColor: color,
        color: "#ffffff",
        fontWeight: "600",
        margin: "0 0 0 2px"
      }
    });
    const selection = vscode3.window.createTextEditorDecorationType({
      backgroundColor: `${color}33`,
      borderRadius: "2px"
    });
    return { caret, selection, name, color };
  }
  dispose() {
    this.stop();
    for (const d of this.disposables) {
      d.dispose();
    }
  }
};

// src/sidebarView.ts
var SidebarViewProvider = class {
  constructor(onAction) {
    this.onAction = onAction;
  }
  static viewType = "vibetogether.panel";
  view;
  state = {
    mode: "idle",
    displayName: "",
    cursorColor: "#61AFEF",
    workspaceName: "",
    readOnly: false,
    followingId: null,
    freeHandAllowed: true,
    liveKeystrokeSync: true,
    latencyMs: null,
    reconnecting: null,
    participants: [],
    chat: [],
    guestCompanions: [],
    hostCompanions: []
  };
  resolveWebviewView(webviewView) {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true
    };
    webviewView.webview.onDidReceiveMessage((msg) => {
      if (msg && typeof msg.type === "string") {
        this.onAction(msg);
      }
    });
    webviewView.webview.html = this.getHtml();
    this.postState();
  }
  updateState(partial) {
    this.state = { ...this.state, ...partial };
    this.postState();
  }
  postState() {
    if (this.view) {
      void this.view.webview.postMessage({
        type: "state",
        state: this.state
      });
    }
  }
  getHtml() {
    return (
      /* html */
      `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style>
  :root {
    --radius: 6px;
  }
  * { box-sizing: border-box; }
  body {
    font-family: var(--vscode-font-family);
    font-size: var(--vscode-font-size);
    color: var(--vscode-foreground);
    background: transparent;
    margin: 0;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .card {
    background: var(--vscode-sideBar-background);
    border: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.2));
    border-radius: var(--radius);
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .title {
    font-weight: 600;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.85;
  }
  .badge {
    font-size: 10px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 999px;
    background: var(--vscode-badge-background);
    color: var(--vscode-badge-foreground);
  }
  .muted {
    font-size: 11px;
    color: var(--vscode-descriptionForeground);
    line-height: 1.4;
  }
  button {
    border: none;
    border-radius: 4px;
    padding: 7px 10px;
    font-family: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    background: var(--vscode-button-background);
    color: var(--vscode-button-foreground);
    transition: opacity 0.12s ease;
  }
  button:hover {
    background: var(--vscode-button-hoverBackground);
  }
  button.secondary {
    background: var(--vscode-button-secondaryBackground);
    color: var(--vscode-button-secondaryForeground);
  }
  button.secondary:hover {
    background: var(--vscode-button-secondaryHoverBackground);
  }
  button.danger {
    background: var(--vscode-inputValidation-errorBackground, #5a1d1d);
    color: var(--vscode-errorForeground, #f48771);
    border: 1px solid var(--vscode-inputValidation-errorBorder, #be1100);
  }
  button.small {
    padding: 3px 7px;
    font-size: 11px;
  }
  input {
    width: 100%;
    padding: 6px 8px;
    border-radius: 4px;
    border: 1px solid var(--vscode-input-border, rgba(128,128,128,0.3));
    background: var(--vscode-input-background);
    color: var(--vscode-input-foreground);
    font-family: inherit;
    font-size: 12px;
  }
  input:focus {
    outline: 1px solid var(--vscode-focusBorder);
  }
  .row {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .invite-box {
    font-family: var(--vscode-editor-font-family, monospace);
    font-size: 11px;
    padding: 6px 8px;
    border-radius: 4px;
    background: var(--vscode-textCodeBlock-background, rgba(0,0,0,0.2));
    word-break: break-all;
    border: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.2));
  }
  .participant {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 0;
    border-bottom: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.12));
  }
  .participant:last-child { border-bottom: none; }
  .p-info {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .p-name {
    font-weight: 500;
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .p-file {
    font-size: 10px;
    color: var(--vscode-descriptionForeground);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .chat-list {
    max-height: 200px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .chat-msg {
    font-size: 12px;
    line-height: 1.35;
    padding: 5px 7px;
    border-radius: 4px;
    background: var(--vscode-textCodeBlock-background, rgba(128,128,128,0.08));
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .chat-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .chat-sender {
    font-weight: 600;
    font-size: 11px;
  }
  .chat-time {
    font-size: 10px;
    color: var(--vscode-descriptionForeground);
    opacity: 0.8;
  }
  .chat-system {
    font-size: 10.5px;
    font-style: italic;
    color: var(--vscode-descriptionForeground);
    text-align: center;
    padding: 2px 4px;
    opacity: 0.9;
  }
  .file-link {
    color: var(--vscode-textLink-foreground, #3794ff);
    text-decoration: underline;
    text-underline-offset: 2px;
    cursor: pointer;
    font-family: var(--vscode-editor-font-family, monospace);
    font-size: 11px;
  }
  .file-link:hover {
    color: var(--vscode-textLink-activeForeground, #4fa8ff);
  }
  .code-ref {
    margin-top: 2px;
    border: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.25));
    border-radius: 4px;
    padding: 5px 6px;
    background: var(--vscode-editor-background, rgba(0,0,0,0.18));
    cursor: pointer;
    transition: border-color 0.12s ease;
  }
  .code-ref:hover {
    border-color: var(--vscode-focusBorder, #007acc);
  }
  .code-ref-loc {
    font-family: var(--vscode-editor-font-family, monospace);
    font-size: 10.5px;
    color: var(--vscode-textLink-foreground, #3794ff);
    font-weight: 600;
    margin-bottom: 2px;
  }
  .code-ref-snippet {
    font-family: var(--vscode-editor-font-family, monospace);
    font-size: 10px;
    white-space: pre-wrap;
    word-break: break-word;
    margin: 0;
    opacity: 0.9;
    max-height: 78px;
    overflow: hidden;
  }
  .latency-pill {
    font-size: 10px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: 999px;
    background: var(--vscode-textCodeBlock-background, rgba(128,128,128,0.18));
    color: var(--vscode-foreground);
  }
  .latency-pill.good { color: #73c991; }
  .latency-pill.warn { color: #e2c08d; }
  .latency-pill.bad { color: #f48771; }
  .reconnect-banner {
    font-size: 11px;
    padding: 6px 8px;
    border-radius: 4px;
    background: var(--vscode-inputValidation-warningBackground, rgba(204,167,0,0.16));
    border: 1px solid var(--vscode-inputValidation-warningBorder, #cca700);
    color: var(--vscode-foreground);
  }
  .companion-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 0;
    border-bottom: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.12));
  }
  .companion-item:last-child { border-bottom: none; }
  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--vscode-descriptionForeground);
    opacity: 0.45;
  }
  .status-dot.online {
    background: #73c991;
    opacity: 1;
    box-shadow: 0 0 0 2px rgba(115, 201, 145, 0.22);
  }
  .companion-tag {
    font-size: 9.5px;
    font-weight: 600;
    padding: 1px 5px;
    border-radius: 999px;
    background: rgba(229, 192, 123, 0.18);
    color: #e5c07b;
    margin-left: 4px;
  }
  .hidden { display: none !important; }
</style>
</head>
<body>
  <div id="idle-view" style="display: flex; flex-direction: column; gap: 12px;">
    <div class="card">
      <div class="title-row">
        <span class="title">VibeTogether</span>
        <span class="badge">No Time Limit</span>
      </div>
      <p class="muted">
        Host your workspace directly from Antigravity or join a teammate's session. Peer-hosted, zero accounts, unlimited duration.
      </p>
      <div style="display: flex; flex-direction: column; gap: 6px;">
        <label class="muted" for="name-input">Your Name &amp; Cursor Color</label>
        <div class="row">
          <input id="name-input" type="text" placeholder="Enter name" style="flex: 1;" />
          <input id="color-input" type="color" value="#61AFEF" title="Choose your cursor color" style="width: 36px; height: 28px; padding: 2px; cursor: pointer;" />
        </div>
      </div>
      <button id="btn-host">Start Hosting Session</button>
      <div style="border-top: 1px solid var(--vscode-widget-border, rgba(128,128,128,0.2)); padding-top: 10px; display: flex; flex-direction: column; gap: 6px;">
        <label class="muted" for="join-input">Have an invite link?</label>
        <div class="row">
          <input id="join-input" type="text" placeholder="ws://192.168.1.10:48231?token=..." />
          <button id="btn-join" class="secondary">Join</button>
        </div>
      </div>
    </div>

    <div id="guest-companions-card" class="card hidden">
      <div class="title-row">
        <span class="title">Companion Workspaces</span>
        <button id="btn-refresh-companions" class="secondary small" title="Check online status">Refresh</button>
      </div>
      <div id="guest-companions-list"></div>
    </div>

    <div id="host-companions-card" class="card hidden">
      <div class="title-row">
        <span class="title">Hosted Companions</span>
        <span id="host-comp-count" class="badge">0</span>
      </div>
      <div id="host-companions-list"></div>
    </div>
  </div>

  <div id="active-view" class="hidden" style="display: flex; flex-direction: column; gap: 12px;">
    <div class="card">
      <div class="title-row">
        <span id="session-mode-label" class="title">Hosting</span>
        <div class="row" style="gap: 4px;">
          <span id="latency-badge" class="latency-pill hidden"></span>
          <span id="session-ro-badge" class="badge">Read-Write</span>
        </div>
      </div>
      <div id="reconnect-banner" class="reconnect-banner hidden"></div>
      <div class="muted" id="session-ws-name"></div>

      <div id="invite-section" class="hidden" style="display: flex; flex-direction: column; gap: 6px;">
        <div class="title-row">
          <span id="invite-label" class="muted">Share this invite link (Same Wi-Fi / LAN):</span>
          <span id="public-badge" class="badge hidden" style="background: rgba(115,201,145,0.2); color: #73c991;">Public \u2022 Internet</span>
        </div>
        <div id="invite-text" class="invite-box"></div>
        <div class="row">
          <button id="btn-copy" class="secondary" style="flex: 1;">Copy Invite</button>
          <button id="btn-ro" class="secondary" style="flex: 1;">Switch to Read-Only</button>
        </div>
        <button id="btn-tunnel" class="secondary">Share over Internet (Anywhere)</button>
      </div>

      <div class="row">
        <button id="btn-freehand" class="secondary" style="flex: 1;">Free Hand</button>
        <button id="btn-syncmode" class="secondary" style="flex: 1;">Sync: Live</button>
      </div>
      <div class="muted" id="freehand-hint">Free Hand: work on any file independently without switching teammates' editors.</div>

      <button id="btn-stop" class="danger">Stop / Leave Session</button>
    </div>

    <div class="card">
      <div class="title-row">
        <span class="title">Participants</span>
        <span id="p-count" class="badge">0</span>
      </div>
      <div id="participants-list"></div>
    </div>

    <div class="card">
      <div class="title-row">
        <span class="title">Session Chat</span>
        <button id="btn-share-sel" class="secondary small" title="Share active editor selection to chat">Share Selection</button>
      </div>
      <div id="chat-list" class="chat-list">
        <div class="muted">No messages yet.</div>
      </div>
      <form id="chat-form" class="row">
        <input id="chat-input" type="text" placeholder="Message teammates or file.ts:42..." />
        <button type="submit" class="secondary">Send</button>
      </form>
    </div>
  </div>

  <script>
    const vscode = acquireVsCodeApi();

    const idleView = document.getElementById('idle-view');
    const activeView = document.getElementById('active-view');
    const nameInput = document.getElementById('name-input');
    const colorInput = document.getElementById('color-input');
    const joinInput = document.getElementById('join-input');
    const inviteSection = document.getElementById('invite-section');
    const inviteLabel = document.getElementById('invite-label');
    const publicBadge = document.getElementById('public-badge');
    const inviteText = document.getElementById('invite-text');
    const btnTunnel = document.getElementById('btn-tunnel');
    const modeLabel = document.getElementById('session-mode-label');
    const latencyBadge = document.getElementById('latency-badge');
    const reconnectBanner = document.getElementById('reconnect-banner');
    const roBadge = document.getElementById('session-ro-badge');
    const wsName = document.getElementById('session-ws-name');
    const btnRo = document.getElementById('btn-ro');
    const freeHandBtn = document.getElementById('btn-freehand');
    const syncModeBtn = document.getElementById('btn-syncmode');
    const freeHandHint = document.getElementById('freehand-hint');
    const pCount = document.getElementById('p-count');
    const pList = document.getElementById('participants-list');
    const chatList = document.getElementById('chat-list');
    const chatInput = document.getElementById('chat-input');
    const guestCompCard = document.getElementById('guest-companions-card');
    const guestCompList = document.getElementById('guest-companions-list');
    const hostCompCard = document.getElementById('host-companions-card');
    const hostCompList = document.getElementById('host-companions-list');
    const hostCompCount = document.getElementById('host-comp-count');

    document.getElementById('btn-refresh-companions').addEventListener('click', () => {
      vscode.postMessage({ type: 'refreshCompanions' });
    });

    function syncProfile() {
      vscode.postMessage({
        type: 'updateProfile',
        payload: JSON.stringify({
          name: nameInput.value.trim(),
          color: colorInput.value,
        }),
      });
    }

    nameInput.addEventListener('change', syncProfile);
    colorInput.addEventListener('change', syncProfile);

    document.getElementById('btn-host').addEventListener('click', () => {
      syncProfile();
      vscode.postMessage({ type: 'startHost' });
    });

    document.getElementById('btn-join').addEventListener('click', () => {
      syncProfile();
      vscode.postMessage({ type: 'joinGuest', payload: joinInput.value.trim() });
    });

    document.getElementById('btn-copy').addEventListener('click', () => {
      vscode.postMessage({ type: 'copyInvite' });
    });

    document.getElementById('btn-ro').addEventListener('click', () => {
      vscode.postMessage({ type: 'toggleReadOnly' });
    });

    btnTunnel.addEventListener('click', () => {
      vscode.postMessage({ type: 'toggleTunnel' });
    });

    freeHandBtn.addEventListener('click', () => {
      vscode.postMessage({ type: 'setFreeHand' });
    });

    syncModeBtn.addEventListener('click', () => {
      vscode.postMessage({ type: 'toggleSyncMode' });
    });

    document.getElementById('btn-stop').addEventListener('click', () => {
      vscode.postMessage({ type: 'stopSession' });
    });

    document.getElementById('btn-share-sel').addEventListener('click', () => {
      const note = chatInput.value.trim();
      vscode.postMessage({ type: 'shareSelection', payload: note });
      chatInput.value = '';
    });

    document.getElementById('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = chatInput.value.trim();
      if (!text) return;
      vscode.postMessage({ type: 'sendChat', payload: text });
      chatInput.value = '';
    });

    function escapeHtml(s) {
      return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    function formatTime(ts) {
      if (!ts) return '';
      const d = new Date(ts);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return hh + ':' + mm;
    }

    function renderChatText(text) {
      const escaped = escapeHtml(text);
      const re = /([A-Za-z0-9_./\\\\-]+\\.[A-Za-z0-9]{1,10}):(\\d+)(?:-(\\d+))?/g;
      return escaped.replace(re, (match, filePath, startLine, endLine) => {
        const end = endLine || startLine;
        return (
          '<span class="file-link" data-path="' +
          filePath.replace(/\\\\/g, '/') +
          '" data-start="' +
          startLine +
          '" data-end="' +
          end +
          '">' +
          match +
          '</span>'
        );
      });
    }

    chatList.addEventListener('click', (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const el = target.closest('.file-link, .code-ref');
      if (!el) return;
      const p = el.getAttribute('data-path');
      const s = Number(el.getAttribute('data-start') || '1');
      const end = Number(el.getAttribute('data-end') || String(s));
      if (p) {
        vscode.postMessage({
          type: 'openCodeRef',
          payload: JSON.stringify({ path: p, startLine: s, endLine: end }),
        });
      }
    });

    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (msg.type !== 'state') return;
      const st = msg.state;

      if (st.mode === 'idle') {
        idleView.classList.remove('hidden');
        activeView.classList.add('hidden');
        if (document.activeElement !== nameInput) {
          nameInput.value = st.displayName || '';
        }
        if (st.cursorColor) {
          colorInput.value = st.cursorColor;
        }

        const gComps = st.guestCompanions || [];
        guestCompCard.classList.toggle('hidden', gComps.length === 0);
        guestCompList.innerHTML = '';
        for (const c of gComps) {
          const item = document.createElement('div');
          item.className = 'companion-item';
          const statusText = c.online
            ? 'Online \xB7 ' + (c.participants || 1) + ' active'
            : 'Offline';
          item.innerHTML =
            '<div class="p-info">' +
              '<span class="status-dot ' + (c.online ? 'online' : '') + '"></span>' +
              '<div style="min-width:0;">' +
                '<div class="p-name">' + escapeHtml(c.workspaceName) + '</div>' +
                '<div class="p-file">' + escapeHtml(c.hostName + ' \u2022 ' + statusText) + '</div>' +
              '</div>' +
            '</div>';
          const acts = document.createElement('div');
          acts.className = 'row';
          const connBtn = document.createElement('button');
          connBtn.className = 'small ' + (c.online ? '' : 'secondary');
          connBtn.disabled = !c.online;
          connBtn.textContent = c.online ? 'Connect' : 'Offline';
          connBtn.onclick = () =>
            vscode.postMessage({ type: 'connectCompanion', payload: c.sessionId });
          acts.appendChild(connBtn);

          const rmBtn = document.createElement('button');
          rmBtn.className = 'small secondary';
          rmBtn.textContent = '\xD7';
          rmBtn.title = 'Remove companion workspace';
          rmBtn.onclick = () =>
            vscode.postMessage({ type: 'removeGuestCompanion', payload: c.sessionId });
          acts.appendChild(rmBtn);
          item.appendChild(acts);
          guestCompList.appendChild(item);
        }

        const hComps = st.hostCompanions || [];
        hostCompCard.classList.toggle('hidden', hComps.length === 0);
        hostCompCount.textContent = String(hComps.length);
        hostCompList.innerHTML = '';
        for (const hw of hComps) {
          const item = document.createElement('div');
          item.className = 'companion-item';
          item.innerHTML =
            '<div class="p-info" style="min-width:0;">' +
              '<div style="min-width:0;">' +
                '<div class="p-name">' + escapeHtml(hw.workspaceName) + '</div>' +
                '<div class="p-file">' +
                  escapeHtml(hw.members.length + ' companion(s) \u2022 Port ' + hw.port) +
                '</div>' +
              '</div>' +
            '</div>';
          const acts = document.createElement('div');
          acts.className = 'row';
          const autoBtn = document.createElement('button');
          autoBtn.className = 'small ' + (hw.autoHost ? '' : 'secondary');
          autoBtn.textContent = hw.autoHost ? 'Auto-Host: On' : 'Auto-Host: Off';
          autoBtn.onclick = () =>
            vscode.postMessage({ type: 'toggleAutoHost', payload: hw.workspaceRoot });
          acts.appendChild(autoBtn);

          const rmBtn = document.createElement('button');
          rmBtn.className = 'small secondary';
          rmBtn.textContent = '\xD7';
          rmBtn.title = 'Remove hosted companion workspace';
          rmBtn.onclick = () =>
            vscode.postMessage({ type: 'removeHostCompanion', payload: hw.workspaceRoot });
          acts.appendChild(rmBtn);
          item.appendChild(acts);
          hostCompList.appendChild(item);
        }
        return;
      }

      idleView.classList.add('hidden');
      activeView.classList.remove('hidden');

      modeLabel.textContent = st.mode === 'host' ? 'Hosting \u2022 Unlimited' : 'Connected \u2022 Unlimited';
      roBadge.textContent = st.readOnly ? 'Read-Only' : 'Read-Write';
      btnRo.textContent = st.readOnly ? 'Switch to Read-Write' : 'Switch to Read-Only';
      wsName.textContent = 'Workspace: ' + (st.workspaceName || 'Session');

      if (st.reconnecting) {
        reconnectBanner.classList.remove('hidden');
        reconnectBanner.textContent =
          'Connection lost. Reconnecting (attempt ' +
          st.reconnecting.attempt +
          '/' +
          st.reconnecting.maxAttempts +
          ')...';
      } else {
        reconnectBanner.classList.add('hidden');
      }

      if (st.mode === 'guest' && st.latencyMs !== null && !st.reconnecting) {
        latencyBadge.classList.remove('hidden', 'good', 'warn', 'bad');
        latencyBadge.textContent = st.latencyMs + ' ms';
        if (st.latencyMs < 80) latencyBadge.classList.add('good');
        else if (st.latencyMs < 200) latencyBadge.classList.add('warn');
        else latencyBadge.classList.add('bad');
      } else {
        latencyBadge.classList.add('hidden');
      }

      if (!st.freeHandAllowed) {
        freeHandBtn.disabled = true;
        freeHandBtn.classList.add('secondary');
        freeHandBtn.textContent = 'Free Hand (Locked)';
        freeHandHint.textContent = 'Host locked your editor to follow the Host.';
      } else if (st.followingId === null) {
        freeHandBtn.disabled = false;
        freeHandBtn.classList.remove('secondary');
        freeHandBtn.textContent = 'Free Hand (On)';
        freeHandHint.textContent = 'Free Hand: you can open and edit any file independently.';
      } else {
        freeHandBtn.disabled = false;
        freeHandBtn.classList.add('secondary');
        freeHandBtn.textContent = 'Switch to Free Hand';
        freeHandHint.textContent = 'Following teammate. Switch any tab or click Free Hand to work independently.';
      }

      syncModeBtn.textContent = st.liveKeystrokeSync ? 'Edits: Live' : 'Edits: On Save';

      if (st.mode === 'host') {
        inviteSection.classList.remove('hidden');
        if (st.publicInviteUrl) {
          inviteLabel.textContent = 'Public link (works from anywhere):';
          publicBadge.classList.remove('hidden');
          inviteText.textContent = st.publicInviteUrl;
          btnTunnel.disabled = false;
          btnTunnel.textContent = 'Stop Internet Tunnel';
        } else if (st.tunnelBusy) {
          inviteLabel.textContent = 'Starting encrypted public tunnel...';
          publicBadge.classList.add('hidden');
          const primary = (st.inviteLan && st.inviteLan[0]) || st.inviteLocal || '';
          inviteText.textContent = primary;
          btnTunnel.disabled = true;
          btnTunnel.textContent = 'Starting Tunnel...';
        } else {
          inviteLabel.textContent = 'Same Wi-Fi / LAN link (click below for anywhere):';
          publicBadge.classList.add('hidden');
          const primary = (st.inviteLan && st.inviteLan[0]) || st.inviteLocal || '';
          inviteText.textContent = primary;
          btnTunnel.disabled = false;
          btnTunnel.textContent = 'Share over Internet (Anywhere)';
        }
      } else {
        inviteSection.classList.add('hidden');
      }

      pCount.textContent = String(st.participants.length);
      pList.innerHTML = '';
      for (const p of st.participants) {
        const isSelf = p.id === st.selfId;
        const isFollowing = st.followingId === p.id;
        const row = document.createElement('div');
        row.className = 'participant';

        const left = document.createElement('div');
        left.className = 'p-info';
        const latencySuffix =
          !p.isHost && typeof p.latencyMs === 'number'
            ? ' \u2022 ' + p.latencyMs + ' ms'
            : '';
        const compBadge = p.isCompanion
          ? '<span class="companion-tag">Companion \u2605</span>'
          : '';
        left.innerHTML =
          '<span class="dot" style="background:' + escapeHtml(p.color) + '"></span>' +
          '<div style="min-width:0;">' +
            '<div class="p-name">' + escapeHtml(p.name) + (p.isHost ? ' (Host)' : '') + (isSelf ? ' (You)' : '') + compBadge + '</div>' +
            '<div class="p-file">' + escapeHtml((p.activeFile || 'Idle') + latencySuffix) + '</div>' +
          '</div>';

        row.appendChild(left);

        if (!isSelf) {
          const actions = document.createElement('div');
          actions.className = 'row';
          actions.style.flexWrap = 'wrap';
          actions.style.justifyContent = 'flex-end';
          if (st.freeHandAllowed) {
            const followBtn = document.createElement('button');
            followBtn.className = 'small ' + (isFollowing ? '' : 'secondary');
            followBtn.textContent = isFollowing ? 'Following' : 'Follow';
            followBtn.onclick = () => vscode.postMessage({ type: 'followUser', payload: p.id });
            actions.appendChild(followBtn);
          }

          if (st.mode === 'host') {
            if (!p.isCompanion) {
              const compBtn = document.createElement('button');
              compBtn.className = 'small secondary';
              compBtn.textContent = 'Make Companion';
              compBtn.title = 'Save this folder as a Companion Workspace so this guest sees when you are online and can tap to connect';
              compBtn.onclick = () => vscode.postMessage({ type: 'makeCompanion', payload: p.id });
              actions.appendChild(compBtn);
            } else if (p.companionId) {
              const revBtn = document.createElement('button');
              revBtn.className = 'small secondary';
              revBtn.textContent = 'Unlink';
              revBtn.title = 'Remove companion status';
              revBtn.onclick = () => vscode.postMessage({ type: 'revokeCompanion', payload: p.companionId });
              actions.appendChild(revBtn);
            }

            const fhBtn = document.createElement('button');
            fhBtn.className = 'small ' + (p.canFreeHand ? 'secondary' : '');
            fhBtn.textContent = p.canFreeHand ? 'Lock' : 'Unlock';
            fhBtn.title = p.canFreeHand ? 'Lock guest to follow Host' : 'Allow guest to use Free Hand';
            fhBtn.onclick = () => vscode.postMessage({ type: 'toggleFreeHand', payload: p.id });
            actions.appendChild(fhBtn);

            const kickBtn = document.createElement('button');
            kickBtn.className = 'small danger';
            kickBtn.textContent = 'Kick';
            kickBtn.onclick = () => vscode.postMessage({ type: 'kickUser', payload: p.id });
            actions.appendChild(kickBtn);
          }
          row.appendChild(actions);
        }

        pList.appendChild(row);
      }

      if (st.chat.length === 0) {
        chatList.innerHTML = '<div class="muted">No messages yet.</div>';
      } else {
        chatList.innerHTML = '';
        for (const c of st.chat) {
          if (c.kind === 'system') {
            const sys = document.createElement('div');
            sys.className = 'chat-system';
            sys.textContent = c.text + (c.timestamp ? ' \xB7 ' + formatTime(c.timestamp) : '');
            chatList.appendChild(sys);
            continue;
          }

          const div = document.createElement('div');
          div.className = 'chat-msg';
          let html =
            '<div class="chat-header">' +
              '<span class="chat-sender" style="color:' + escapeHtml(c.color) + '">' +
              escapeHtml(c.senderName) +
              '</span>' +
              '<span class="chat-time">' + escapeHtml(formatTime(c.timestamp)) + '</span>' +
            '</div>';

          if (c.text) {
            html += '<div>' + renderChatText(c.text) + '</div>';
          }

          if (c.codeRef) {
            const loc =
              c.codeRef.path +
              ':' +
              c.codeRef.startLine +
              (c.codeRef.endLine > c.codeRef.startLine ? '-' + c.codeRef.endLine : '');
            html +=
              '<div class="code-ref" data-path="' + escapeHtml(c.codeRef.path) +
              '" data-start="' + escapeHtml(c.codeRef.startLine) +
              '" data-end="' + escapeHtml(c.codeRef.endLine) + '">' +
                '<div class="code-ref-loc">' + escapeHtml(loc) + '</div>' +
                (c.codeRef.snippet
                  ? '<pre class="code-ref-snippet">' + escapeHtml(c.codeRef.snippet) + '</pre>'
                  : '') +
              '</div>';
          }

          div.innerHTML = html;
          chatList.appendChild(div);
        }
        chatList.scrollTop = chatList.scrollHeight;
      }
    });
  </script>
</body>
</html>`
    );
  }
};

// src/companionStore.ts
var http2 = __toESM(require("http"));
var https = __toESM(require("https"));
var HOST_STORAGE_KEY = "vibetogether.hostCompanions";
var GUEST_STORAGE_KEY = "vibetogether.guestCompanions";
function normalizeRoot(p) {
  return p.replace(/[\\/]+$/, "").toLowerCase();
}
var CompanionStore = class {
  constructor(storage) {
    this.storage = storage;
  }
  getHostWorkspaces() {
    return this.storage.get(HOST_STORAGE_KEY) ?? [];
  }
  getHostWorkspace(workspaceRoot) {
    const key = normalizeRoot(workspaceRoot);
    return this.getHostWorkspaces().find((w) => normalizeRoot(w.workspaceRoot) === key);
  }
  async upsertHostWorkspace(ws) {
    const list = this.getHostWorkspaces();
    const key = normalizeRoot(ws.workspaceRoot);
    const idx = list.findIndex((w) => normalizeRoot(w.workspaceRoot) === key);
    if (idx === -1) {
      list.push(ws);
    } else {
      list[idx] = ws;
    }
    await this.storage.update(HOST_STORAGE_KEY, list);
  }
  async addHostMember(workspaceRoot, member) {
    const ws = this.getHostWorkspace(workspaceRoot);
    if (!ws) return void 0;
    const existing = ws.members.find((m) => m.companionId === member.companionId);
    if (!existing) {
      ws.members.push(member);
      await this.upsertHostWorkspace(ws);
    }
    return ws;
  }
  async removeHostMember(workspaceRoot, companionId) {
    const ws = this.getHostWorkspace(workspaceRoot);
    if (!ws) return;
    ws.members = ws.members.filter((m) => m.companionId !== companionId);
    await this.upsertHostWorkspace(ws);
  }
  async setHostAutoHost(workspaceRoot, autoHost) {
    const ws = this.getHostWorkspace(workspaceRoot);
    if (!ws) return;
    ws.autoHost = autoHost;
    await this.upsertHostWorkspace(ws);
  }
  async removeHostWorkspace(workspaceRoot) {
    const key = normalizeRoot(workspaceRoot);
    const next = this.getHostWorkspaces().filter(
      (w) => normalizeRoot(w.workspaceRoot) !== key
    );
    await this.storage.update(HOST_STORAGE_KEY, next);
  }
  getGuestWorkspaces() {
    return this.storage.get(GUEST_STORAGE_KEY) ?? [];
  }
  async saveGuestInvite(invite) {
    const list = this.getGuestWorkspaces();
    const idx = list.findIndex((w) => w.sessionId === invite.sessionId);
    const entry = {
      companionId: invite.companionId,
      sessionId: invite.sessionId,
      workspaceName: invite.workspaceName,
      hostName: invite.hostName,
      hostColor: invite.hostColor,
      wsUrls: Array.from(new Set(invite.wsUrls.filter(Boolean))),
      token: invite.token,
      port: invite.port,
      addedAt: idx === -1 ? Date.now() : list[idx].addedAt,
      lastConnectedAt: Date.now()
    };
    if (idx === -1) {
      list.push(entry);
    } else {
      list[idx] = entry;
    }
    await this.storage.update(GUEST_STORAGE_KEY, list);
  }
  async markGuestConnected(sessionId) {
    const list = this.getGuestWorkspaces();
    const found = list.find((w) => w.sessionId === sessionId);
    if (found) {
      found.lastConnectedAt = Date.now();
      await this.storage.update(GUEST_STORAGE_KEY, list);
    }
  }
  async removeGuestWorkspace(sessionId) {
    const next = this.getGuestWorkspaces().filter((w) => w.sessionId !== sessionId);
    await this.storage.update(GUEST_STORAGE_KEY, next);
  }
};
function wsUrlToStatusUrl(wsUrl) {
  try {
    const parsed = new URL(wsUrl.trim());
    parsed.protocol = parsed.protocol === "wss:" ? "https:" : "http:";
    parsed.search = "";
    parsed.pathname = "/vibetogether/status";
    return parsed.toString();
  } catch {
    return null;
  }
}
function fetchStatusJson(url, timeoutMs) {
  return new Promise((resolve2) => {
    const lib = url.startsWith("https:") ? https : http2;
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve2(val);
    };
    const req = lib.get(url, { timeout: timeoutMs }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        finish(null);
        return;
      }
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(
            Buffer.concat(chunks).toString("utf8")
          );
          if (parsed && parsed.ok === true && typeof parsed.sessionId === "string") {
            finish(parsed);
          } else {
            finish(null);
          }
        } catch {
          finish(null);
        }
      });
    });
    req.on("timeout", () => {
      req.destroy();
      finish(null);
    });
    req.on("error", () => finish(null));
  });
}
async function checkCompanionOnline(companion, timeoutMs = 1500) {
  for (const wsUrl of companion.wsUrls) {
    const statusUrl = wsUrlToStatusUrl(wsUrl);
    if (!statusUrl) continue;
    const status = await fetchStatusJson(statusUrl, timeoutMs);
    if (status && status.sessionId === companion.sessionId) {
      return {
        ...companion,
        workspaceName: status.workspaceName || companion.workspaceName,
        hostName: status.hostName || companion.hostName,
        hostColor: status.hostColor || companion.hostColor,
        online: true,
        activeUrl: wsUrl,
        participants: status.participants
      };
    }
  }
  return {
    ...companion,
    online: false
  };
}

// src/tunnelManager.ts
var import_child_process = require("child_process");
var fs2 = __toESM(require("fs"));
var https2 = __toESM(require("https"));
var path3 = __toESM(require("path"));
function getCloudflaredAssetInfo(platform = process.platform, arch = process.arch) {
  const base = "https://github.com/cloudflare/cloudflared/releases/latest/download";
  if (platform === "win32") {
    const filename = arch === "ia32" ? "cloudflared-windows-386.exe" : "cloudflared-windows-amd64.exe";
    return {
      filename,
      downloadUrl: `${base}/${filename}`,
      isTarGz: false,
      localBinaryName: "cloudflared.exe"
    };
  }
  if (platform === "linux") {
    const filename = arch === "arm64" ? "cloudflared-linux-arm64" : "cloudflared-linux-amd64";
    return {
      filename,
      downloadUrl: `${base}/${filename}`,
      isTarGz: false,
      localBinaryName: "cloudflared"
    };
  }
  if (platform === "darwin") {
    const filename = arch === "arm64" ? "cloudflared-darwin-arm64.tgz" : "cloudflared-darwin-amd64.tgz";
    return {
      filename,
      downloadUrl: `${base}/${filename}`,
      isTarGz: true,
      localBinaryName: "cloudflared"
    };
  }
  return null;
}
function parseTunnelUrl(output) {
  const match = output.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
  if (!match) return null;
  return match[0].replace(/^https:\/\//i, "wss://");
}
function checkBinaryWorks(cmd) {
  return new Promise((resolve2) => {
    (0, import_child_process.execFile)(cmd, ["--version"], { timeout: 5e3 }, (err) => {
      resolve2(!err);
    });
  });
}
function downloadWithRedirects(url, destPath, redirectsLeft = 5) {
  return new Promise((resolve2, reject) => {
    if (redirectsLeft <= 0) {
      reject(new Error("Too many redirects while downloading cloudflared."));
      return;
    }
    const req = https2.get(
      url,
      { headers: { "User-Agent": "VibeTogether-Extension" } },
      (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          const nextUrl = new URL(res.headers.location, url).toString();
          downloadWithRedirects(nextUrl, destPath, redirectsLeft - 1).then(
            resolve2,
            reject
          );
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(
            new Error(`Failed to download cloudflared (HTTP ${res.statusCode}).`)
          );
          return;
        }
        const file = fs2.createWriteStream(destPath);
        res.pipe(file);
        file.on("finish", () => {
          file.close(() => resolve2());
        });
        file.on("error", (err) => {
          file.close(() => {
            fs2.unlink(destPath, () => {
            });
            reject(err);
          });
        });
      }
    );
    req.on("error", (err) => {
      fs2.unlink(destPath, () => {
      });
      reject(err);
    });
  });
}
function extractTarGz(archivePath, outDir) {
  return new Promise((resolve2, reject) => {
    (0, import_child_process.execFile)("tar", ["-xzf", archivePath, "-C", outDir], (err) => {
      if (err) reject(err);
      else resolve2();
    });
  });
}
var TunnelManager = class {
  constructor(storageBinDir) {
    this.storageBinDir = storageBinDir;
  }
  proc = null;
  publicWsUrl = null;
  async findBinary() {
    const asset = getCloudflaredAssetInfo();
    const localPath = asset ? path3.join(this.storageBinDir, asset.localBinaryName) : path3.join(
      this.storageBinDir,
      process.platform === "win32" ? "cloudflared.exe" : "cloudflared"
    );
    if (fs2.existsSync(localPath) && await checkBinaryWorks(localPath)) {
      return localPath;
    }
    if (await checkBinaryWorks("cloudflared")) {
      return "cloudflared";
    }
    return null;
  }
  async downloadBinary() {
    const asset = getCloudflaredAssetInfo();
    if (!asset) {
      throw new Error(
        `Automatic tunnel download is not supported on ${process.platform}/${process.arch}.`
      );
    }
    await fs2.promises.mkdir(this.storageBinDir, { recursive: true });
    const finalPath = path3.join(this.storageBinDir, asset.localBinaryName);
    if (asset.isTarGz) {
      const archivePath = path3.join(this.storageBinDir, asset.filename);
      await downloadWithRedirects(asset.downloadUrl, archivePath);
      await extractTarGz(archivePath, this.storageBinDir);
      await fs2.promises.rm(archivePath, { force: true });
    } else {
      await downloadWithRedirects(asset.downloadUrl, finalPath);
    }
    if (process.platform !== "win32") {
      await fs2.promises.chmod(finalPath, 493);
    }
    return finalPath;
  }
  async start(localPort, onLog, onExit, timeoutMs = 25e3) {
    this.stop();
    const bin = await this.findBinary();
    if (!bin) {
      throw new Error("CLOUDFLARED_NOT_FOUND");
    }
    return new Promise((resolve2, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.stop();
          reject(new Error("Timed out waiting for public tunnel URL."));
        }
      }, timeoutMs);
      const child = (0, import_child_process.spawn)(
        bin,
        [
          "tunnel",
          "--url",
          `http://127.0.0.1:${localPort}`,
          "--protocol",
          "http2",
          "--no-autoupdate"
        ],
        { windowsHide: true }
      );
      this.proc = child;
      let candidateUrl = null;
      let registered = false;
      const tryResolve = () => {
        if (!settled && candidateUrl && registered) {
          settled = true;
          clearTimeout(timer);
          this.publicWsUrl = candidateUrl;
          resolve2(candidateUrl);
        }
      };
      const handleOutput = (chunk) => {
        const text = chunk.toString("utf8");
        onLog?.(text.trim());
        if (!settled) {
          const wsUrl = parseTunnelUrl(text);
          if (wsUrl) {
            candidateUrl = wsUrl;
          }
          if (/Registered tunnel connection/i.test(text)) {
            registered = true;
          }
          tryResolve();
        }
      };
      child.stdout?.on("data", handleOutput);
      child.stderr?.on("data", handleOutput);
      child.on("error", (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.proc = null;
          reject(err);
        }
      });
      child.on("close", () => {
        const wasActive = this.publicWsUrl !== null;
        this.proc = null;
        this.publicWsUrl = null;
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error("Tunnel process exited before providing a URL."));
        } else if (wasActive) {
          onExit?.();
        }
      });
    });
  }
  stop() {
    this.publicWsUrl = null;
    if (this.proc) {
      try {
        this.proc.kill();
      } catch {
      }
      this.proc = null;
    }
  }
};

// src/extension.ts
var hostServer = null;
var guestClient = null;
var hostWatcher = null;
var presenceTimer = null;
var tunnelManager = null;
var publicInviteUrl = null;
var statusBar;
var chatHistory = [];
var activeHostRoot = null;
function activate(context) {
  const companionStore = new CompanionStore(context.globalState);
  tunnelManager = new TunnelManager(
    path4.join(context.globalStorageUri.fsPath, "bin")
  );
  const fsProvider = new PairFileSystemProvider();
  const editorSync = new EditorSyncManager();
  const cursorManager = new CursorManager(editorSync);
  const output = vscode4.window.createOutputChannel("VibeTogether");
  let guestCompanionViews = [];
  let presenceCheckInFlight = false;
  async function refreshCompanionsPresence() {
    const savedHost = companionStore.getHostWorkspaces();
    const savedGuest = companionStore.getGuestWorkspaces();
    if (savedGuest.length === 0) {
      guestCompanionViews = [];
      sidebar.updateState({
        hostCompanions: savedHost,
        guestCompanions: []
      });
      return;
    }
    if (presenceCheckInFlight) return;
    presenceCheckInFlight = true;
    try {
      guestCompanionViews = await Promise.all(
        savedGuest.map((c) => checkCompanionOnline(c, 1500))
      );
      sidebar.updateState({
        hostCompanions: savedHost,
        guestCompanions: guestCompanionViews
      });
    } finally {
      presenceCheckInFlight = false;
    }
  }
  async function handleToggleTunnel() {
    if (!hostServer || !tunnelManager) {
      vscode4.window.showWarningMessage("Start hosting a session first.");
      return;
    }
    if (publicInviteUrl) {
      tunnelManager.stop();
      publicInviteUrl = null;
      sidebar.updateState({ publicInviteUrl: void 0, tunnelBusy: false });
      vscode4.window.showInformationMessage("Public internet tunnel stopped.");
      return;
    }
    let bin = await tunnelManager.findBinary();
    if (!bin) {
      const choice = await vscode4.window.showInformationMessage(
        "To share outside your Wi-Fi, VibeTogether uses Cloudflare's free Quick Tunnel (no account required). Download it automatically once?",
        { modal: true },
        "Download Automatically"
      );
      if (choice !== "Download Automatically") return;
      try {
        sidebar.updateState({ tunnelBusy: true });
        await vscode4.window.withProgress(
          {
            location: vscode4.ProgressLocation.Notification,
            title: "VibeTogether: Downloading Cloudflare Quick Tunnel...",
            cancellable: false
          },
          async () => {
            bin = await tunnelManager.downloadBinary();
          }
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        sidebar.updateState({ tunnelBusy: false });
        vscode4.window.showErrorMessage(`Could not download tunnel helper: ${msg}`);
        return;
      }
    }
    sidebar.updateState({ tunnelBusy: true });
    try {
      const wsOrigin = await tunnelManager.start(
        hostServer.port,
        (line) => output.appendLine(`[Tunnel] ${line}`),
        () => {
          publicInviteUrl = null;
          sidebar.updateState({ publicInviteUrl: void 0, tunnelBusy: false });
          output.appendLine("[Tunnel] Exited unexpectedly.");
        }
      );
      publicInviteUrl = `${wsOrigin}?token=${hostServer.token}`;
      await vscode4.env.clipboard.writeText(publicInviteUrl);
      sidebar.updateState({ publicInviteUrl, tunnelBusy: false });
      vscode4.window.showInformationMessage(
        "Public internet link copied! Teammates anywhere in the world can join."
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      publicInviteUrl = null;
      sidebar.updateState({ publicInviteUrl: void 0, tunnelBusy: false });
      vscode4.window.showErrorMessage(`Failed to start internet tunnel: ${msg}`);
    }
  }
  async function handleMakeCompanion(participantId) {
    if (!hostServer || !activeHostRoot) return;
    const folder = vscode4.workspace.workspaceFolders?.[0];
    if (!folder) return;
    let hw = companionStore.getHostWorkspace(activeHostRoot);
    if (!hw) {
      hw = {
        workspaceRoot: activeHostRoot,
        workspaceName: folder.name,
        sessionId: hostServer.sessionId,
        token: hostServer.token,
        port: hostServer.port,
        autoHost: true,
        members: [],
        createdAt: Date.now()
      };
      await companionStore.upsertHostWorkspace(hw);
    }
    const res = hostServer.makeParticipantCompanion(participantId);
    if (!res) return;
    await companionStore.addHostMember(activeHostRoot, {
      companionId: res.invite.companionId,
      name: res.participant.name,
      color: res.participant.color,
      addedAt: Date.now()
    });
    sidebar.updateState({ hostCompanions: companionStore.getHostWorkspaces() });
    vscode4.window.showInformationMessage(
      `${res.participant.name} is now a Companion for "${folder.name}". Auto-host is enabled when you open this folder.`
    );
  }
  const sidebar = new SidebarViewProvider((action) => {
    switch (action.type) {
      case "startHost":
        void vscode4.commands.executeCommand("vibetogether.startSession");
        break;
      case "joinGuest":
        void joinSession(action.payload);
        break;
      case "stopSession":
        void vscode4.commands.executeCommand("vibetogether.stopSession");
        break;
      case "copyInvite":
        void vscode4.commands.executeCommand("vibetogether.copyInvite");
        break;
      case "toggleReadOnly":
        void vscode4.commands.executeCommand("vibetogether.toggleReadOnly");
        break;
      case "toggleTunnel":
        void handleToggleTunnel();
        break;
      case "followUser":
        if (action.payload) {
          const followingId = cursorManager.toggleFollow(action.payload);
          sidebar.updateState({ followingId });
        }
        break;
      case "setFreeHand":
        cursorManager.setFreeHand();
        sidebar.updateState({ followingId: null });
        break;
      case "toggleSyncMode": {
        const next = !editorSync.isLiveKeystrokeSync();
        editorSync.setLiveKeystrokeSync(next);
        sidebar.updateState({ liveKeystrokeSync: next });
        vscode4.window.showInformationMessage(
          next ? "VibeTogether: Edits now sync live as you type." : "VibeTogether: Edits now sync only when you save (Free Hand)."
        );
        break;
      }
      case "kickUser":
        if (hostServer && action.payload) {
          hostServer.kickParticipant(action.payload);
        }
        break;
      case "toggleFreeHand":
        if (hostServer && action.payload) {
          const target = hostServer.getParticipants().find((p) => p.id === action.payload);
          if (target) {
            hostServer.setParticipantFreeHand(target.id, !target.canFreeHand);
          }
        }
        break;
      case "updateProfile":
        if (action.payload) {
          try {
            const parsed = JSON.parse(action.payload);
            const cfg = vscode4.workspace.getConfiguration("vibetogether");
            if (typeof parsed.name === "string") {
              void cfg.update(
                "displayName",
                parsed.name,
                vscode4.ConfigurationTarget.Global
              );
            }
            if (typeof parsed.color === "string") {
              void cfg.update(
                "cursorColor",
                parsed.color,
                vscode4.ConfigurationTarget.Global
              );
            }
            sidebar.updateState({
              displayName: parsed.name || getDisplayName(),
              cursorColor: parsed.color || getCursorColor()
            });
          } catch {
          }
        }
        break;
      case "sendChat":
        if (action.payload) {
          if (hostServer) hostServer.sendHostChat(action.payload);
          else if (guestClient) guestClient.sendChat(action.payload);
        }
        break;
      case "shareSelection":
        void shareSelectionToChat(action.payload);
        break;
      case "openCodeRef":
        void openCodeRef(action.payload);
        break;
      case "makeCompanion":
        if (action.payload) {
          void handleMakeCompanion(action.payload);
        }
        break;
      case "revokeCompanion":
        if (action.payload && activeHostRoot) {
          hostServer?.revokeCompanion(action.payload);
          void companionStore.removeHostMember(activeHostRoot, action.payload).then(() => {
            sidebar.updateState({
              hostCompanions: companionStore.getHostWorkspaces()
            });
          });
        }
        break;
      case "refreshCompanions":
        void refreshCompanionsPresence();
        break;
      case "connectCompanion":
        if (action.payload) {
          const target = guestCompanionViews.find(
            (c) => c.sessionId === action.payload
          );
          if (target && target.online && target.activeUrl) {
            const url = `${target.activeUrl}?token=${target.token}`;
            void joinSession(url, target.companionId);
          } else {
            vscode4.window.showWarningMessage(
              "That companion workspace appears offline right now."
            );
          }
        }
        break;
      case "removeGuestCompanion":
        if (action.payload) {
          void companionStore.removeGuestWorkspace(action.payload).then(() => refreshCompanionsPresence());
        }
        break;
      case "removeHostCompanion":
        if (action.payload) {
          void companionStore.removeHostWorkspace(action.payload).then(() => {
            sidebar.updateState({
              hostCompanions: companionStore.getHostWorkspaces()
            });
          });
        }
        break;
      case "toggleAutoHost":
        if (action.payload) {
          const existing = companionStore.getHostWorkspace(action.payload);
          if (existing) {
            void companionStore.setHostAutoHost(action.payload, !existing.autoHost).then(() => {
              sidebar.updateState({
                hostCompanions: companionStore.getHostWorkspaces()
              });
            });
          }
        }
        break;
    }
  });
  statusBar = vscode4.window.createStatusBarItem(
    vscode4.StatusBarAlignment.Left,
    100
  );
  statusBar.command = "vibetogether.panel.focus";
  updateStatusBar("idle", 0);
  statusBar.show();
  context.subscriptions.push(
    vscode4.workspace.registerFileSystemProvider(PAIR_FS_SCHEME, fsProvider, {
      isCaseSensitive: process.platform !== "win32"
    }),
    vscode4.window.registerWebviewViewProvider(
      SidebarViewProvider.viewType,
      sidebar,
      { webviewOptions: { retainContextWhenHidden: true } }
    ),
    editorSync,
    cursorManager,
    statusBar,
    output
  );
  function getDisplayName() {
    const cfg = vscode4.workspace.getConfiguration("vibetogether");
    return cfg.get("displayName", "").trim();
  }
  function getCursorColor() {
    const cfg = vscode4.workspace.getConfiguration("vibetogether");
    const configured = cfg.get("cursorColor", "#61AFEF").trim();
    return /^#[0-9a-fA-F]{6}$/.test(configured) ? configured : "#61AFEF";
  }
  sidebar.updateState({
    displayName: getDisplayName(),
    cursorColor: getCursorColor()
  });
  function updateStatusBar(mode, count, opts) {
    if (mode === "idle") {
      statusBar.text = "$(broadcast) VibeTogether";
      statusBar.tooltip = "Start or join an unlimited live coding session";
    } else if (mode === "host") {
      statusBar.text = `$(radio-tower) Hosting (${count})`;
      statusBar.tooltip = "VibeTogether Host Session active (no time limit)";
    } else if (opts?.reconnecting) {
      statusBar.text = "$(sync~spin) Reconnecting...";
      statusBar.tooltip = "VibeTogether lost connection and is reconnecting...";
    } else {
      const rtt = typeof opts?.latencyMs === "number" ? ` \xB7 ${opts.latencyMs}ms` : "";
      statusBar.text = `$(plug) Connected (${count})${rtt}`;
      statusBar.tooltip = `VibeTogether Guest Session active${rtt} (no time limit)`;
    }
  }
  async function shareSelectionToChat(note) {
    if (!hostServer && !guestClient) {
      vscode4.window.showWarningMessage(
        "Start or join a VibeTogether session before sharing code."
      );
      return;
    }
    const editor = vscode4.window.activeTextEditor;
    if (!editor) {
      vscode4.window.showWarningMessage("Open a file to share a code selection.");
      return;
    }
    const relPath = editorSync.toRelPath(editor.document.uri);
    if (!relPath) {
      vscode4.window.showWarningMessage(
        "Active file is outside the shared VibeTogether workspace."
      );
      return;
    }
    const sel = editor.selection;
    const startLine = sel.start.line + 1;
    const endLine = sel.isEmpty ? startLine : sel.end.line + 1;
    const rawText = sel.isEmpty ? editor.document.lineAt(sel.start.line).text : editor.document.getText(sel);
    const snippetLines = rawText.split(/\r?\n/).slice(0, 6);
    const snippet = snippetLines.join("\n").slice(0, 300);
    const codeRef = {
      path: relPath,
      startLine,
      endLine,
      snippet
    };
    const text = note?.trim() || "";
    if (hostServer) hostServer.sendHostChat(text, codeRef);
    else if (guestClient) guestClient.sendChat(text, codeRef);
  }
  async function openCodeRef(payload) {
    if (!payload) return;
    try {
      const ref = JSON.parse(payload);
      if (!ref.path) return;
      const uri = editorSync.toUri(ref.path);
      const doc = await vscode4.workspace.openTextDocument(uri);
      const editor = await vscode4.window.showTextDocument(doc, {
        preview: true
      });
      const startIdx = Math.max(0, (ref.startLine || 1) - 1);
      const endIdx = Math.max(startIdx, (ref.endLine || ref.startLine || 1) - 1);
      const clampedStart = Math.min(startIdx, Math.max(0, doc.lineCount - 1));
      const clampedEnd = Math.min(endIdx, Math.max(0, doc.lineCount - 1));
      const startPos = new vscode4.Position(clampedStart, 0);
      const endPos = doc.lineAt(clampedEnd).range.end;
      const range = new vscode4.Range(startPos, endPos);
      editor.selection = new vscode4.Selection(startPos, startPos);
      editor.revealRange(range, vscode4.TextEditorRevealType.InCenter);
    } catch {
      vscode4.window.showWarningMessage("Could not open the referenced file.");
    }
  }
  function appendChat(msg) {
    chatHistory = [...chatHistory.slice(-99), msg];
    sidebar.updateState({ chat: chatHistory });
  }
  async function startHostSession(isAutoHost = false) {
    if (hostServer || guestClient) {
      if (!isAutoHost) {
        vscode4.window.showWarningMessage(
          "A VibeTogether session is already active. Stop it first."
        );
      }
      return;
    }
    const folder = vscode4.workspace.workspaceFolders?.[0];
    if (!folder || folder.uri.scheme !== "file") {
      if (!isAutoHost) {
        vscode4.window.showErrorMessage(
          "Open a local workspace folder before hosting a VibeTogether session."
        );
      }
      return;
    }
    const savedCompanion = companionStore.getHostWorkspace(folder.uri.fsPath);
    const cfg = vscode4.workspace.getConfiguration("vibetogether");
    const preferredPort = savedCompanion?.port || cfg.get("port", 48231);
    const readOnlyByDefault = cfg.get("readOnlyByDefault", false);
    const displayName = getDisplayName() || "Host";
    const cursorColor = getCursorColor();
    chatHistory = [];
    const server = new HostServer(
      folder.uri.fsPath,
      folder.name,
      displayName,
      cursorColor,
      readOnlyByDefault,
      {
        onParticipantsChanged: (participants) => {
          cursorManager.setParticipants(participants, "host");
          updateStatusBar("host", participants.length);
          sidebar.updateState({ participants });
        },
        onChatMessage: (msg) => appendChat(msg),
        onRemoteDocChange: (relPath, _version, edits) => {
          void editorSync.applyRemoteEdits(relPath, edits);
        },
        onReadDocumentText: (relPath) => editorSync.readHostDocumentText(relPath),
        onSaveDocument: (relPath) => editorSync.saveHostDocument(relPath),
        onRemoteCursor: (participantId, relPath, selections) => {
          cursorManager.updateRemoteCursor(participantId, relPath, selections);
        },
        onLog: (line) => output.appendLine(`[Host] ${line}`)
      },
      savedCompanion ? {
        fixedSessionId: savedCompanion.sessionId,
        fixedToken: savedCompanion.token,
        companionIds: savedCompanion.members.map((m) => m.companionId)
      } : void 0
    );
    try {
      let port;
      try {
        port = await server.start(preferredPort);
      } catch {
        port = await server.start(0);
      }
      hostServer = server;
      activeHostRoot = folder.uri.fsPath;
      editorSync.setHostMode(folder.uri.fsPath, (relPath, edits) => {
        server.broadcastHostDocChange(relPath, edits);
      });
      cursorManager.start(
        (relPath, selections) => server.broadcastHostCursor(relPath, selections),
        (followingId) => sidebar.updateState({ followingId })
      );
      hostWatcher = vscode4.workspace.createFileSystemWatcher("**/*");
      const pushFs = (type, uri) => {
        const rel = editorSync.toRelPath(uri);
        if (rel && !rel.startsWith(".git/") && !rel.startsWith("node_modules/")) {
          server.broadcastFsEvents([{ type, path: rel }]);
        }
      };
      hostWatcher.onDidCreate((uri) => pushFs(2, uri));
      hostWatcher.onDidChange((uri) => pushFs(1, uri));
      hostWatcher.onDidDelete((uri) => pushFs(3, uri));
      const invites = server.getInviteLinks();
      const primaryInvite = invites.lan[0] || invites.local;
      if (!isAutoHost) {
        await vscode4.env.clipboard.writeText(primaryInvite);
      }
      sidebar.updateState({
        mode: "host",
        displayName,
        cursorColor,
        workspaceName: folder.name,
        readOnly: server.readOnly,
        inviteLocal: invites.local,
        inviteLan: invites.lan,
        port,
        selfId: "host",
        followingId: null,
        freeHandAllowed: true,
        liveKeystrokeSync: editorSync.isLiveKeystrokeSync(),
        latencyMs: null,
        reconnecting: null,
        participants: server.getParticipants(),
        chat: [],
        hostCompanions: companionStore.getHostWorkspaces()
      });
      updateStatusBar("host", 1);
      if (isAutoHost) {
        vscode4.window.showInformationMessage(
          `VibeTogether auto-hosted companion workspace "${folder.name}" on port ${port}.`
        );
      } else {
        vscode4.window.showInformationMessage(
          `VibeTogether session started on port ${port}! Invite link copied to clipboard.`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!isAutoHost) {
        vscode4.window.showErrorMessage(`Failed to start VibeTogether host: ${msg}`);
      }
    }
  }
  async function joinSession(prefilledUrl, companionId) {
    if (hostServer || guestClient) {
      vscode4.window.showWarningMessage(
        "A VibeTogether session is already active. Stop it first."
      );
      return;
    }
    const inviteUrl = prefilledUrl || await vscode4.window.showInputBox({
      prompt: "Paste the VibeTogether invite link from your host",
      placeHolder: "ws://192.168.1.10:48231?token=...",
      ignoreFocusOut: true
    });
    if (!inviteUrl) return;
    const displayName = getDisplayName() || "Guest";
    const cursorColor = getCursorColor();
    chatHistory = [];
    const client = new GuestClient({
      onConnected: (info) => {
        fsProvider.setClient(client);
        editorSync.setGuestMode(
          (relPath, edits) => client.sendDocChange(relPath, edits),
          (relPath) => client.openDoc(relPath),
          (relPath) => client.sendDocSave(relPath)
        );
        cursorManager.start(
          (relPath, selections) => client.sendCursor(relPath, selections),
          (followingId) => sidebar.updateState({ followingId })
        );
        cursorManager.setParticipants(info.participants, info.participantId);
        const pairRoot = vscode4.Uri.parse(`${PAIR_FS_SCHEME}:/`);
        const existing = vscode4.workspace.workspaceFolders || [];
        const hasPair = existing.some((f) => f.uri.scheme === PAIR_FS_SCHEME);
        if (!hasPair) {
          vscode4.workspace.updateWorkspaceFolders(0, 0, {
            uri: pairRoot,
            name: `VibeTogether: ${info.workspaceName}`
          });
        }
        sidebar.updateState({
          mode: "guest",
          displayName,
          cursorColor,
          workspaceName: info.workspaceName,
          readOnly: info.readOnly,
          selfId: info.participantId,
          followingId: null,
          freeHandAllowed: cursorManager.isFreeHandAllowed(),
          liveKeystrokeSync: editorSync.isLiveKeystrokeSync(),
          latencyMs: client.latencyMs,
          reconnecting: null,
          participants: info.participants,
          chat: []
        });
        updateStatusBar("guest", info.participants.length, {
          latencyMs: client.latencyMs
        });
        vscode4.window.showInformationMessage(
          `Joined VibeTogether workspace "${info.workspaceName}"!`
        );
      },
      onReconnecting: (attempt, maxAttempts) => {
        sidebar.updateState({ reconnecting: { attempt, maxAttempts } });
        updateStatusBar("guest", client.participants.length, {
          reconnecting: true
        });
      },
      onReconnected: (info) => {
        cursorManager.setParticipants(info.participants, info.participantId);
        sidebar.updateState({
          readOnly: info.readOnly,
          selfId: info.participantId,
          reconnecting: null,
          participants: info.participants
        });
        updateStatusBar("guest", info.participants.length, {
          latencyMs: client.latencyMs
        });
        const activeEditor = vscode4.window.activeTextEditor;
        if (activeEditor) {
          const relPath = editorSync.toRelPath(activeEditor.document.uri);
          if (relPath) client.openDoc(relPath);
        }
        vscode4.window.showInformationMessage("Reconnected to VibeTogether session!");
      },
      onLatencyChanged: (latencyMs) => {
        sidebar.updateState({ latencyMs });
        updateStatusBar("guest", client.participants.length, { latencyMs });
      },
      onCompanionInvite: (invite) => {
        void (async () => {
          const choice = await vscode4.window.showInformationMessage(
            `${invite.hostName} made you a Companion for "${invite.workspaceName}". Save it for 1-tap connect whenever they're online?`,
            "Save Companion",
            "Not Now"
          );
          if (choice === "Save Companion") {
            await companionStore.saveGuestInvite(invite);
            await refreshCompanionsPresence();
            vscode4.window.showInformationMessage(
              `Saved Companion Workspace "${invite.workspaceName}".`
            );
          }
        })();
      },
      onDisconnected: (reason) => {
        cleanupSession();
        vscode4.window.showInformationMessage(
          `VibeTogether session ended: ${reason}`
        );
      },
      onParticipantsChanged: (participants) => {
        cursorManager.setParticipants(participants, client.participantId);
        updateStatusBar("guest", participants.length, {
          latencyMs: client.latencyMs
        });
        sidebar.updateState({
          participants,
          freeHandAllowed: cursorManager.isFreeHandAllowed()
        });
      },
      onReadOnlyChanged: (readOnly) => {
        sidebar.updateState({ readOnly });
        vscode4.window.showInformationMessage(
          `Host switched session to ${readOnly ? "Read-Only" : "Read-Write"}`
        );
      },
      onFsEvents: (changes) => fsProvider.emitRemoteChanges(changes),
      onDocSnapshot: (relPath, _version, text) => {
        void editorSync.applySnapshot(relPath, text);
      },
      onRemoteDocChange: (relPath, _version, edits) => {
        void editorSync.applyRemoteEdits(relPath, edits);
      },
      onRemoteCursor: (participantId, relPath, selections) => {
        cursorManager.updateRemoteCursor(participantId, relPath, selections);
      },
      onChatMessage: (msg) => appendChat(msg),
      onLog: (line) => output.appendLine(`[Guest] ${line}`)
    });
    try {
      await client.connect(inviteUrl, displayName, cursorColor, false, companionId);
      guestClient = client;
      if (companionId && client.sessionId) {
        await companionStore.markGuestConnected(client.sessionId);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      vscode4.window.showErrorMessage(`Could not join session: ${msg}`);
      client.disconnect();
    }
  }
  function cleanupSession() {
    if (hostWatcher) {
      hostWatcher.dispose();
      hostWatcher = null;
    }
    if (hostServer) {
      hostServer.stop();
      hostServer = null;
    }
    if (tunnelManager) {
      tunnelManager.stop();
    }
    publicInviteUrl = null;
    activeHostRoot = null;
    if (guestClient) {
      guestClient.disconnect();
      guestClient = null;
    }
    fsProvider.setClient(null);
    editorSync.clearMode();
    cursorManager.stop();
    chatHistory = [];
    const existing = vscode4.workspace.workspaceFolders || [];
    const pairIdx = existing.findIndex((f) => f.uri.scheme === PAIR_FS_SCHEME);
    if (pairIdx !== -1) {
      vscode4.workspace.updateWorkspaceFolders(pairIdx, 1);
    }
    updateStatusBar("idle", 0);
    sidebar.updateState({
      mode: "idle",
      workspaceName: "",
      readOnly: false,
      inviteLocal: void 0,
      inviteLan: void 0,
      publicInviteUrl: void 0,
      tunnelBusy: false,
      selfId: void 0,
      followingId: null,
      latencyMs: null,
      reconnecting: null,
      participants: [],
      chat: []
    });
  }
  context.subscriptions.push(
    vscode4.commands.registerCommand(
      "vibetogether.startSession",
      () => startHostSession()
    ),
    vscode4.commands.registerCommand(
      "vibetogether.joinSession",
      () => joinSession()
    ),
    vscode4.commands.registerCommand("vibetogether.stopSession", () => {
      cleanupSession();
      vscode4.window.showInformationMessage("VibeTogether session stopped.");
    }),
    vscode4.commands.registerCommand("vibetogether.copyInvite", async () => {
      if (!hostServer) {
        vscode4.window.showWarningMessage("You are not hosting a session.");
        return;
      }
      const invites = hostServer.getInviteLinks();
      const link = publicInviteUrl || invites.lan[0] || invites.local;
      await vscode4.env.clipboard.writeText(link);
      vscode4.window.showInformationMessage(
        publicInviteUrl ? "Public internet invite link copied!" : "Invite link copied to clipboard!"
      );
    }),
    vscode4.commands.registerCommand("vibetogether.toggleReadOnly", () => {
      if (!hostServer) {
        vscode4.window.showWarningMessage(
          "Only the host can toggle read-only mode."
        );
        return;
      }
      hostServer.setReadOnly(!hostServer.readOnly);
      sidebar.updateState({ readOnly: hostServer.readOnly });
    }),
    vscode4.commands.registerCommand(
      "vibetogether.followUser",
      (participantId) => {
        if (participantId) {
          const followingId = cursorManager.toggleFollow(participantId);
          sidebar.updateState({ followingId });
        }
      }
    ),
    vscode4.commands.registerCommand(
      "vibetogether.shareSelection",
      () => shareSelectionToChat()
    )
  );
  sidebar.updateState({
    hostCompanions: companionStore.getHostWorkspaces()
  });
  void refreshCompanionsPresence();
  presenceTimer = setInterval(() => {
    if (!hostServer && !guestClient && companionStore.getGuestWorkspaces().length > 0) {
      void refreshCompanionsPresence();
    }
  }, 8e3);
  context.subscriptions.push({
    dispose: () => {
      if (presenceTimer) {
        clearInterval(presenceTimer);
        presenceTimer = null;
      }
    }
  });
  const activeFolder = vscode4.workspace.workspaceFolders?.[0];
  if (activeFolder && activeFolder.uri.scheme === "file") {
    const saved = companionStore.getHostWorkspace(activeFolder.uri.fsPath);
    if (saved && saved.autoHost) {
      void startHostSession(true);
    }
  }
}
function deactivate() {
  if (presenceTimer) {
    clearInterval(presenceTimer);
    presenceTimer = null;
  }
  if (tunnelManager) {
    tunnelManager.stop();
  }
  publicInviteUrl = null;
  if (hostWatcher) {
    hostWatcher.dispose();
    hostWatcher = null;
  }
  if (hostServer) {
    hostServer.stop();
    hostServer = null;
  }
  if (guestClient) {
    guestClient.disconnect();
    guestClient = null;
  }
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  activate,
  deactivate
});
//# sourceMappingURL=extension.js.map
