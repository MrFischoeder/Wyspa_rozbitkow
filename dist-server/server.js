import { createRequire } from "node:module";
import { randomBytes, randomInt as randomInt$1 } from "node:crypto";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
// \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esmMin = (fn, res, err) => () => {
	if (err) throw err[0];
	try {
		return fn && (res = fn(fn = 0)), res;
	} catch (e) {
		throw err = [e], e;
	}
};
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
var __exportAll = (all, flags) => {
	let target = Object.setPrototypeOf({}, null);
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return flags & 2 ? target : Object.preventExtensions(target);
};
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") {
		for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
			desc = __getOwnPropDesc(from, key);
			__defProp(to, key, {
				get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
				enumerable: !desc || desc.enumerable
			});
		}
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));
var __toCommonJS = (mod) => __hasOwnProp.call(mod, "module.exports") ? mod["module.exports"] : __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var __requireESM = /* @__PURE__ */ (() => {
	var cache = /* @__PURE__ */ new WeakMap();
	return (mod) => {
		var value = cache.get(mod);
		if (value) return value;
		value = __toCommonJS(mod);
		cache.set(mod, value);
		return value;
	};
})();
var __require = /* #__PURE__ */ (() => createRequire(import.meta.url))();
// node_modules/ws/lib/constants.js
var require_constants = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var BINARY_TYPES = [
		"nodebuffer",
		"arraybuffer",
		"fragments"
	];
	var hasBlob = typeof Blob !== "undefined";
	if (hasBlob) BINARY_TYPES.push("blob");
	module.exports = {
		BINARY_TYPES,
		CLOSE_TIMEOUT: 3e4,
		EMPTY_BUFFER: Buffer.alloc(0),
		GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
		hasBlob,
		kForOnEventAttribute: Symbol("kIsForOnEventAttribute"),
		kListener: Symbol("kListener"),
		kStatusCode: Symbol("status-code"),
		kWebSocket: Symbol("websocket"),
		NOOP: () => {}
	};
}));
// __vite-optional-peer-dep:bufferutil:ws
var __vite_optional_peer_dep_bufferutil_ws_exports = /* @__PURE__ */ __exportAll({ default: () => __vite_optional_peer_dep_bufferutil_ws_default });
var __vite_optional_peer_dep_bufferutil_ws_default;
var init___vite_optional_peer_dep_bufferutil_ws = __esmMin((() => {
	__vite_optional_peer_dep_bufferutil_ws_default = {};
	throw new Error(`Could not resolve "bufferutil" imported by "ws". Is it installed?`);
}));
// node_modules/ws/lib/buffer-util.js
var require_buffer_util = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { websocketMask, websocketUnmask } = __require("http");
	var { types: { isAnyArrayBuffer } } = __require("util");
	var { EMPTY_BUFFER } = require_constants();
	var FastBuffer = Buffer[Symbol.species];
	/**
	* Merges an array of buffers into a new buffer.
	*
	* @param {Buffer[]} list The array of buffers to concat
	* @param {Number} totalLength The total length of buffers in the list
	* @return {Buffer} The resulting buffer
	* @public
	*/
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
		if (offset < totalLength) return new FastBuffer(target.buffer, target.byteOffset, offset);
		return target;
	}
	/**
	* Merges an array of buffers into a new unpooled buffer.
	*
	* @param {Buffer[]} list The array of buffers to concat
	* @param {Number} totalLength The total length of buffers in the list
	* @return {Buffer} The resulting buffer
	* @public
	*/
	function concatSlow(list, totalLength) {
		if (list.length === 0) return EMPTY_BUFFER;
		if (list.length === 1) {
			const buf = list[0];
			if (buf.length === buf.buffer.byteLength) return buf;
			const target = Buffer.allocUnsafeSlow(buf.length);
			target.set(buf);
			return target;
		}
		const target = Buffer.allocUnsafeSlow(totalLength);
		let offset = 0;
		for (let i = 0; i < list.length; i++) {
			const buf = list[i];
			target.set(buf, offset);
			offset += buf.length;
		}
		if (offset < totalLength) return new FastBuffer(target.buffer, target.byteOffset, offset);
		return target;
	}
	/**
	* Masks a buffer using the given mask.
	*
	* @param {Buffer} source The buffer to mask
	* @param {Buffer} mask The mask to use
	* @param {Buffer} output The buffer where to store the result
	* @param {Number} offset The offset at which to start writing
	* @param {Number} length The number of bytes to mask.
	* @public
	*/
	function _mask(source, mask, output, offset, length) {
		for (let i = 0; i < length; i++) output[offset + i] = source[i] ^ mask[i & 3];
	}
	/**
	* Unmasks a buffer using the given mask.
	*
	* @param {Buffer} buffer The buffer to unmask
	* @param {Buffer} mask The mask to use
	* @public
	*/
	function _unmask(buffer, mask) {
		for (let i = 0; i < buffer.length; i++) buffer[i] ^= mask[i & 3];
	}
	/**
	* Converts a buffer to an `ArrayBuffer`.
	*
	* @param {Buffer} buf The buffer to convert
	* @return {ArrayBuffer} Converted buffer
	* @public
	*/
	function toArrayBuffer(buf) {
		if (buf.length === buf.buffer.byteLength) return buf.buffer;
		return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
	}
	/**
	* Converts `data` to a `Buffer`.
	*
	* @param {*} data The data to convert
	* @return {Buffer} The buffer
	* @throws {TypeError}
	* @public
	*/
	function toBuffer(data) {
		toBuffer.readOnly = true;
		if (Buffer.isBuffer(data)) return data;
		let buf;
		if (isAnyArrayBuffer(data)) buf = new FastBuffer(data);
		else if (ArrayBuffer.isView(data)) buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
		else {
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
	/* istanbul ignore else */
	if (websocketMask) {
		module.exports.mask = function(source, mask, output, offset, length) {
			if (length < 24) _mask(source, mask, output, offset, length);
			else websocketMask(source, mask, output, offset, length);
		};
		module.exports.unmask = function(buffer, mask) {
			if (buffer.length < 24) _unmask(buffer, mask);
			else websocketUnmask(buffer, mask);
		};
	} else if (!process.env.WS_NO_BUFFER_UTIL) try {
		const bufferUtil = (init___vite_optional_peer_dep_bufferutil_ws(), __requireESM(__vite_optional_peer_dep_bufferutil_ws_exports));
		module.exports.mask = function(source, mask, output, offset, length) {
			if (length < 48) _mask(source, mask, output, offset, length);
			else bufferUtil.mask(source, mask, output, offset, length);
		};
		module.exports.unmask = function(buffer, mask) {
			if (buffer.length < 32) _unmask(buffer, mask);
			else bufferUtil.unmask(buffer, mask);
		};
	} catch (e) {}
}));
// node_modules/ws/lib/limiter.js
var require_limiter = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var kDone = Symbol("kDone");
	var kRun = Symbol("kRun");
	/**
	* A very simple job queue with adjustable concurrency. Adapted from
	* https://github.com/STRML/async-limiter
	*/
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
			this.concurrency = concurrency || 1e400;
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
	module.exports = Limiter;
}));
// node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var zlib = __require("zlib");
	var bufferUtil = require_buffer_util();
	var Limiter = require_limiter();
	var { kStatusCode, NOOP } = require_constants();
	var FastBuffer = Buffer[Symbol.species];
	var TRAILER = Buffer.from([
		0,
		0,
		255,
		255
	]);
	var kPerMessageDeflate = Symbol("permessage-deflate");
	var kTotalLength = Symbol("total-length");
	var kCallback = Symbol("callback");
	var kBuffers = Symbol("buffers");
	var windowBitsRegex = /^(?:[89]|1[0-5])$/;
	var zlibLimiter;
	/**
	* permessage-deflate implementation.
	*/
	var PerMessageDeflate = class {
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
			if (!zlibLimiter) zlibLimiter = new Limiter(this._options.concurrencyLimit !== void 0 ? this._options.concurrencyLimit : 10);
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
			if (this._options.serverNoContextTakeover) params.server_no_context_takeover = true;
			if (this._options.clientNoContextTakeover) params.client_no_context_takeover = true;
			if (this._options.serverMaxWindowBits) params.server_max_window_bits = this._options.serverMaxWindowBits;
			if (this._options.clientMaxWindowBits) params.client_max_window_bits = this._options.clientMaxWindowBits;
			else if (this._options.clientMaxWindowBits == null) params.client_max_window_bits = true;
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
				if (callback) callback(/* @__PURE__ */ new Error("The deflate stream was closed while data was being processed"));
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
				if (opts.serverNoContextTakeover === false && params.server_no_context_takeover || params.server_max_window_bits && (opts.serverMaxWindowBits === false || typeof opts.serverMaxWindowBits === "number" && opts.serverMaxWindowBits > params.server_max_window_bits) || typeof opts.clientMaxWindowBits === "number" && (typeof params.client_max_window_bits === "number" ? opts.clientMaxWindowBits > params.client_max_window_bits : !params.client_max_window_bits)) return false;
				return true;
			});
			if (!accepted) throw new Error("None of the extension offers can be accepted");
			if (opts.serverNoContextTakeover) accepted.server_no_context_takeover = true;
			if (opts.clientNoContextTakeover) accepted.client_no_context_takeover = true;
			if (typeof opts.serverMaxWindowBits === "number") accepted.server_max_window_bits = opts.serverMaxWindowBits;
			if (typeof opts.clientMaxWindowBits === "number") accepted.client_max_window_bits = opts.clientMaxWindowBits;
			else if (accepted.client_max_window_bits === true || opts.clientMaxWindowBits === false) delete accepted.client_max_window_bits;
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
			if (response.length > 1) throw new Error("Multiple extension negotiation responses");
			const params = response[0];
			if (!params.client_no_context_takeover) {
				if (this._options.clientNoContextTakeover) params.client_no_context_takeover = true;
			} else if (this._options.clientNoContextTakeover === false) throw new Error("Unexpected parameter \"client_no_context_takeover\"");
			if (this._options.serverNoContextTakeover && !params.server_no_context_takeover) throw new Error("Missing parameter \"server_no_context_takeover\"");
			if (!params.client_max_window_bits) {
				if (typeof this._options.clientMaxWindowBits === "number") params.client_max_window_bits = this._options.clientMaxWindowBits;
			} else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) throw new Error("Unexpected or invalid parameter \"client_max_window_bits\"");
			if (typeof this._options.serverMaxWindowBits === "number" && (!params.server_max_window_bits || params.server_max_window_bits > this._options.serverMaxWindowBits)) throw new Error("Missing or invalid parameter \"server_max_window_bits\"");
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
					if (value.length > 1) throw new Error(`Parameter "${key}" must have only a single value`);
					value = value[0];
					if (key === "client_max_window_bits") {
						if (value !== true) {
							if (!windowBitsRegex.test(value)) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
							value = +value;
						} else if (!this._isServer) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
					} else if (key === "server_max_window_bits") {
						if (!windowBitsRegex.test(value)) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
						value = +value;
					} else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
						if (value !== true) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
					} else throw new Error(`Unknown parameter "${key}"`);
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
				if (!this._inflate) return;
				const data = (fin ? bufferUtil.concat : bufferUtil.concatSlow)(this._inflate[kBuffers], this._inflate[kTotalLength]);
				if (this._inflate._readableState.endEmitted) {
					this._inflate.close();
					this._inflate = null;
				} else {
					this._inflate[kTotalLength] = 0;
					this._inflate[kBuffers] = [];
					if (fin && this.params[`${endpoint}_no_context_takeover`]) this._inflate.reset();
				}
				callback(null, data);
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
				if (!this._deflate) return;
				let data = bufferUtil.concat(this._deflate[kBuffers], this._deflate[kTotalLength]);
				if (fin) data = new FastBuffer(data.buffer, data.byteOffset, data.length - 4);
				this._deflate[kCallback] = null;
				this._deflate[kTotalLength] = 0;
				this._deflate[kBuffers] = [];
				if (fin && this.params[`${endpoint}_no_context_takeover`]) this._deflate.reset();
				callback(null, data);
			});
		}
	};
	module.exports = PerMessageDeflate;
	/**
	* The listener of the `zlib.DeflateRaw` stream `'data'` event.
	*
	* @param {Buffer} chunk A chunk of data
	* @private
	*/
	function deflateOnData(chunk) {
		this[kBuffers].push(chunk);
		this[kTotalLength] += chunk.length;
	}
	/**
	* The listener of the `zlib.InflateRaw` stream `'data'` event.
	*
	* @param {Buffer} chunk A chunk of data
	* @private
	*/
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
		const err = /* @__PURE__ */ new RangeError("Max payload size exceeded");
		err.code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
		err[kStatusCode] = 1009;
		this[kCallback](err);
	}
	/**
	* The listener of the `zlib.InflateRaw` stream `'error'` event.
	*
	* @param {Error} err The emitted error
	* @private
	*/
	function inflateOnError(err) {
		this[kPerMessageDeflate]._inflate = null;
		err[kStatusCode] = 1007;
		this[kCallback](err);
	}
}));
// __vite-optional-peer-dep:utf-8-validate:ws
var __vite_optional_peer_dep_utf_8_validate_ws_exports = /* @__PURE__ */ __exportAll({ default: () => __vite_optional_peer_dep_utf_8_validate_ws_default });
var __vite_optional_peer_dep_utf_8_validate_ws_default;
var init___vite_optional_peer_dep_utf_8_validate_ws = __esmMin((() => {
	__vite_optional_peer_dep_utf_8_validate_ws_default = {};
	throw new Error(`Could not resolve "utf-8-validate" imported by "ws". Is it installed?`);
}));
// node_modules/ws/lib/validation.js
var require_validation = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { isUtf8 } = __require("buffer");
	var { hasBlob } = require_constants();
	/**
	* Checks if a status code is allowed in a close frame.
	*
	* @param {Number} code The status code
	* @return {Boolean} `true` if the status code is valid, else `false`
	* @public
	*/
	function isValidStatusCode(code) {
		return code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
	}
	/**
	* Checks if a given buffer contains only correct UTF-8.
	* Ported from https://www.cl.cam.ac.uk/%7Emgk25/ucs/utf8_check.c by
	* Markus Kuhn.
	*
	* @param {Buffer} buf The buffer to check
	* @return {Boolean} `true` if `buf` contains only correct UTF-8, else `false`
	* @public
	*/
	function _isValidUTF8(buf) {
		const len = buf.length;
		let i = 0;
		while (i < len) if ((buf[i] & 128) === 0) i++;
		else if ((buf[i] & 224) === 192) {
			if (i + 1 === len || (buf[i + 1] & 192) !== 128 || (buf[i] & 254) === 192) return false;
			i += 2;
		} else if ((buf[i] & 240) === 224) {
			if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || buf[i] === 237 && (buf[i + 1] & 224) === 160) return false;
			i += 3;
		} else if ((buf[i] & 248) === 240) {
			if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) return false;
			i += 4;
		} else return false;
		return true;
	}
	/**
	* Determines whether a value is a `Blob`.
	*
	* @param {*} value The value to be tested
	* @return {Boolean} `true` if `value` is a `Blob`, else `false`
	* @private
	*/
	function isBlob(value) {
		return hasBlob && typeof value === "object" && typeof value.arrayBuffer === "function" && typeof value.type === "string" && typeof value.stream === "function" && (value[Symbol.toStringTag] === "Blob" || value[Symbol.toStringTag] === "File");
	}
	module.exports = {
		isBlob,
		isValidStatusCode,
		isValidUTF8: _isValidUTF8,
		tokenChars: [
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
		]
	};
	/* istanbul ignore else */
	if (isUtf8) module.exports.isValidUTF8 = function(buf) {
		return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
	};
	else if (!process.env.WS_NO_UTF_8_VALIDATE) try {
		const isValidUTF8 = (init___vite_optional_peer_dep_utf_8_validate_ws(), __requireESM(__vite_optional_peer_dep_utf_8_validate_ws_exports));
		module.exports.isValidUTF8 = function(buf) {
			return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
		};
	} catch (e) {}
}));
// node_modules/ws/lib/receiver.js
var require_receiver = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { Writable } = __require("stream");
	var PerMessageDeflate = require_permessage_deflate();
	var { BINARY_TYPES, EMPTY_BUFFER, kStatusCode, kWebSocket } = require_constants();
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
	/**
	* HyBi Receiver implementation.
	*
	* @extends Writable
	*/
	var Receiver = class extends Writable {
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
			this._headIndex = 0;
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
		/**
		* Consumes `n` bytes from the buffered data.
		*
		* @param {Number} n The number of bytes to consume
		* @return {Buffer} The consumed bytes
		* @private
		*/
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
			if (!this._fin && !this._compressed && this._state === GET_DATA) dst = Buffer.allocUnsafeSlow(n);
			else dst = Buffer.allocUnsafe(n);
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
		/**
		* Flushes already consumed buffers.
		*
		* @private
		*/
		flushConsumedBuffers() {
			if (this._headIndex === 0) return;
			this._buffers.splice(0, this._headIndex);
			this._headIndex = 0;
		}
		/**
		* Starts the parsing loop.
		*
		* @param {Function} cb Callback
		* @private
		*/
		startLoop(cb) {
			this._loop = true;
			do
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
			while (this._loop);
			this.flushConsumedBuffers();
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
			let buf = this._buffers[this._headIndex];
			if (buf.length > 2) {
				this._bufferedBytes -= 2;
				this._buffers[this._headIndex] = new FastBuffer(buf.buffer, buf.byteOffset + 2, buf.length - 2);
			} else buf = this.consume(2);
			if ((buf[0] & 48) !== 0) {
				cb(this.createError(RangeError, "RSV2 and RSV3 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_2_3"));
				return;
			}
			const compressed = (buf[0] & 64) === 64;
			if (compressed && !this._extensions[PerMessageDeflate.extensionName]) {
				cb(this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1"));
				return;
			}
			this._fin = (buf[0] & 128) === 128;
			this._opcode = buf[0] & 15;
			this._payloadLength = buf[1] & 127;
			if (this._opcode === 0) {
				if (compressed) {
					cb(this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1"));
					return;
				}
				if (!this._fragmented) {
					cb(this.createError(RangeError, "invalid opcode 0", true, 1002, "WS_ERR_INVALID_OPCODE"));
					return;
				}
				this._opcode = this._fragmented;
			} else if (this._opcode === 1 || this._opcode === 2) {
				if (this._fragmented) {
					cb(this.createError(RangeError, `invalid opcode ${this._opcode}`, true, 1002, "WS_ERR_INVALID_OPCODE"));
					return;
				}
				this._compressed = compressed;
			} else if (this._opcode > 7 && this._opcode < 11) {
				if (!this._fin) {
					cb(this.createError(RangeError, "FIN must be set", true, 1002, "WS_ERR_EXPECTED_FIN"));
					return;
				}
				if (compressed) {
					cb(this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1"));
					return;
				}
				if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
					cb(this.createError(RangeError, `invalid payload length ${this._payloadLength}`, true, 1002, "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH"));
					return;
				}
			} else {
				cb(this.createError(RangeError, `invalid opcode ${this._opcode}`, true, 1002, "WS_ERR_INVALID_OPCODE"));
				return;
			}
			if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
			this._masked = (buf[1] & 128) === 128;
			if (this._isServer) {
				if (!this._masked) {
					cb(this.createError(RangeError, "MASK must be set", true, 1002, "WS_ERR_EXPECTED_MASK"));
					return;
				}
			} else if (this._masked) {
				cb(this.createError(RangeError, "MASK must be clear", true, 1002, "WS_ERR_UNEXPECTED_MASK"));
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
			if (num > Math.pow(2, 21) - 1) {
				cb(this.createError(RangeError, "Unsupported WebSocket frame: payload length > 2^53 - 1", false, 1009, "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH"));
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
					cb(this.createError(RangeError, "Max payload size exceeded", false, 1009, "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"));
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
				if (this._masked && (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0) unmask(data, this._mask);
			}
			this._mask = void 0;
			if (this._opcode > 7) {
				this.controlMessage(data, cb);
				return;
			}
			if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
				cb(this.createError(RangeError, "Too many message fragments", false, 1008, "WS_ERR_TOO_MANY_BUFFERED_PARTS"));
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
			this._extensions[PerMessageDeflate.extensionName].decompress(data, this._fin, (err, buf) => {
				if (err) return cb(err);
				if (buf.length) {
					this._messageLength += buf.length;
					if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
						cb(this.createError(RangeError, "Max payload size exceeded", false, 1009, "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"));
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
				if (this._binaryType === "nodebuffer") data = concat(fragments, messageLength);
				else if (this._binaryType === "arraybuffer") data = toArrayBuffer(concat(fragments, messageLength));
				else if (this._binaryType === "blob") data = new Blob(fragments);
				else data = fragments;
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
					cb(this.createError(Error, "invalid UTF-8 sequence", true, 1007, "WS_ERR_INVALID_UTF8"));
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
						cb(this.createError(RangeError, `invalid status code ${code}`, true, 1002, "WS_ERR_INVALID_CLOSE_CODE"));
						return;
					}
					const buf = new FastBuffer(data.buffer, data.byteOffset + 2, data.length - 2);
					if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
						cb(this.createError(Error, "invalid UTF-8 sequence", true, 1007, "WS_ERR_INVALID_UTF8"));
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
			const err = new ErrorCtor(prefix ? `Invalid WebSocket frame: ${message}` : message);
			Error.captureStackTrace(err, this.createError);
			err.code = errorCode;
			err[kStatusCode] = statusCode;
			return err;
		}
	};
	module.exports = Receiver;
}));
// node_modules/ws/lib/sender.js
var require_sender = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { Duplex } = __require("stream");
	var { randomFillSync } = __require("crypto");
	var { types: { isUint8Array } } = __require("util");
	var PerMessageDeflate = require_permessage_deflate();
	var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
	var { isBlob, isValidStatusCode } = require_validation();
	var { mask: applyMask, toBuffer } = require_buffer_util();
	var kByteLength = Symbol("kByteLength");
	var maskBuffer = Buffer.alloc(4);
	var RANDOM_POOL_SIZE = 8192;
	var randomPool;
	var randomPoolPointer = RANDOM_POOL_SIZE;
	var DEFAULT = 0;
	var DEFLATING = 1;
	var GET_BLOB_DATA = 2;
	module.exports = class Sender {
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
				if (options.generateMask) options.generateMask(mask);
				else {
					if (randomPoolPointer === RANDOM_POOL_SIZE) {
						/* istanbul ignore else  */
						if (randomPool === void 0) randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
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
				if ((!options.mask || skipMasking) && options[kByteLength] !== void 0) dataLength = options[kByteLength];
				else {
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
			if (payloadLength === 126) target.writeUInt16BE(dataLength, 2);
			else if (payloadLength === 127) {
				target[2] = target[3] = 0;
				target.writeUIntBE(dataLength, 4, 6);
			}
			if (!options.mask) return dataLength ? [target, data] : [target];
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
			if (code === void 0) buf = EMPTY_BUFFER;
			else if (typeof code !== "number" || !isValidStatusCode(code)) throw new TypeError("First argument must be a valid error code number");
			else if (data === void 0 || !data.length) {
				buf = Buffer.allocUnsafe(2);
				buf.writeUInt16BE(code, 0);
			} else {
				const length = Buffer.byteLength(data);
				if (length > 123) throw new RangeError("The message must not be greater than 123 bytes");
				buf = Buffer.allocUnsafe(2 + length);
				buf.writeUInt16BE(code, 0);
				if (typeof data === "string") buf.write(data, 2);
				else if (isUint8Array(data)) buf.set(data, 2);
				else throw new TypeError("Second argument must be a string or a Uint8Array");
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
			if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				buf,
				false,
				options,
				cb
			]);
			else this.sendFrame(Sender.frame(buf, options), cb);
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
			if (byteLength > 125) throw new RangeError("The data size must not be greater than 125 bytes");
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
				if (this._state !== DEFAULT) this.enqueue([
					this.getBlobData,
					data,
					false,
					options,
					cb
				]);
				else this.getBlobData(data, false, options, cb);
			} else if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				data,
				false,
				options,
				cb
			]);
			else this.sendFrame(Sender.frame(data, options), cb);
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
			if (byteLength > 125) throw new RangeError("The data size must not be greater than 125 bytes");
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
				if (this._state !== DEFAULT) this.enqueue([
					this.getBlobData,
					data,
					false,
					options,
					cb
				]);
				else this.getBlobData(data, false, options, cb);
			} else if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				data,
				false,
				options,
				cb
			]);
			else this.sendFrame(Sender.frame(data, options), cb);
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
				if (rsv1 && perMessageDeflate && perMessageDeflate.params[perMessageDeflate._isServer ? "server_no_context_takeover" : "client_no_context_takeover"]) rsv1 = byteLength >= perMessageDeflate._threshold;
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
				if (this._state !== DEFAULT) this.enqueue([
					this.getBlobData,
					data,
					this._compress,
					opts,
					cb
				]);
				else this.getBlobData(data, this._compress, opts, cb);
			} else if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				data,
				this._compress,
				opts,
				cb
			]);
			else this.dispatch(data, this._compress, opts, cb);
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
					const err = /* @__PURE__ */ new Error("The socket was closed while the blob was being read");
					process.nextTick(callCallbacks, this, err, cb);
					return;
				}
				this._bufferedBytes -= options[kByteLength];
				const data = toBuffer(arrayBuffer);
				if (!compress) {
					this._state = DEFAULT;
					this.sendFrame(Sender.frame(data, options), cb);
					this.dequeue();
				} else this.dispatch(data, compress, options, cb);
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
				this.sendFrame(Sender.frame(data, options), cb);
				return;
			}
			const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
			this._bufferedBytes += options[kByteLength];
			this._state = DEFLATING;
			perMessageDeflate.compress(data, options.fin, (_, buf) => {
				if (this._socket.destroyed) {
					const err = /* @__PURE__ */ new Error("The socket was closed while data was being compressed");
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
			} else this._socket.write(list[0], cb);
		}
	};
	/**
	* Calls queued callbacks with an error.
	*
	* @param {Sender} sender The `Sender` instance
	* @param {Error} err The error to call the callbacks with
	* @param {Function} [cb] The first callback
	* @private
	*/
	function callCallbacks(sender, err, cb) {
		if (typeof cb === "function") cb(err);
		for (let i = 0; i < sender._queue.length; i++) {
			const params = sender._queue[i];
			const callback = params[params.length - 1];
			if (typeof callback === "function") callback(err);
		}
	}
	/**
	* Handles a `Sender` error.
	*
	* @param {Sender} sender The `Sender` instance
	* @param {Error} err The error
	* @param {Function} [cb] The first pending callback
	* @private
	*/
	function onError(sender, err, cb) {
		callCallbacks(sender, err, cb);
		sender.onerror(err);
	}
}));
// node_modules/ws/lib/event-target.js
var require_event_target = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { kForOnEventAttribute, kListener } = require_constants();
	var kCode = Symbol("kCode");
	var kData = Symbol("kData");
	var kError = Symbol("kError");
	var kMessage = Symbol("kMessage");
	var kReason = Symbol("kReason");
	var kTarget = Symbol("kTarget");
	var kType = Symbol("kType");
	var kWasClean = Symbol("kWasClean");
	/**
	* Class representing an event.
	*/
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
	/**
	* Class representing a close event.
	*
	* @extends Event
	*/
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
	/**
	* Class representing an error event.
	*
	* @extends Event
	*/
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
	/**
	* Class representing a message event.
	*
	* @extends Event
	*/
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
	module.exports = {
		CloseEvent,
		ErrorEvent,
		Event,
		EventTarget: {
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
				for (const listener of this.listeners(type)) if (!options[kForOnEventAttribute] && listener[kListener] === handler && !listener[kForOnEventAttribute]) return;
				let wrapper;
				if (type === "message") wrapper = function onMessage(data, isBinary) {
					const event = new MessageEvent("message", { data: isBinary ? data : data.toString() });
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else if (type === "close") wrapper = function onClose(code, message) {
					const event = new CloseEvent("close", {
						code,
						reason: message.toString(),
						wasClean: this._closeFrameReceived && this._closeFrameSent
					});
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else if (type === "error") wrapper = function onError(error) {
					const event = new ErrorEvent("error", {
						error,
						message: error.message
					});
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else if (type === "open") wrapper = function onOpen() {
					const event = new Event("open");
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else return;
				wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
				wrapper[kListener] = handler;
				if (options.once) this.once(type, wrapper);
				else this.on(type, wrapper);
			},
			/**
			* Remove an event listener.
			*
			* @param {String} type A string representing the event type to remove
			* @param {(Function|Object)} handler The listener to remove
			* @public
			*/
			removeEventListener(type, handler) {
				for (const listener of this.listeners(type)) if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
					this.removeListener(type, listener);
					break;
				}
			}
		},
		MessageEvent
	};
	/**
	* Call an event listener
	*
	* @param {(Function|Object)} listener The listener to call
	* @param {*} thisArg The value to use as `this`` when calling the listener
	* @param {Event} event The event to pass to the listener
	* @private
	*/
	function callListener(listener, thisArg, event) {
		if (typeof listener === "object" && listener.handleEvent) listener.handleEvent.call(listener, event);
		else listener.call(thisArg, event);
	}
}));
// node_modules/ws/lib/extension.js
var require_extension = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { tokenChars } = require_validation();
	/**
	* Adds an offer to the map of extension offers or a parameter to the map of
	* parameters.
	*
	* @param {Object} dest The map of extension offers or parameters
	* @param {String} name The extension or parameter name
	* @param {(Object|Boolean|String)} elem The extension parameters or the
	*     parameter value
	* @private
	*/
	function push(dest, name, elem) {
		if (dest[name] === void 0) dest[name] = [elem];
		else dest[name].push(elem);
	}
	/**
	* Parses the `Sec-WebSocket-Extensions` header into an object.
	*
	* @param {String} header The field value of the header
	* @return {Object} The parsed object
	* @public
	*/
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
		for (; i < header.length; i++) {
			code = header.charCodeAt(i);
			if (extensionName === void 0) {
				if (end === -1 && tokenChars[code] === 1) {
					if (start === -1) start = i;
				} else if (i !== 0 && (code === 32 || code === 9)) {
					if (end === -1 && start !== -1) end = i;
				} else if (code === 59 || code === 44) {
					if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
					if (end === -1) end = i;
					const name = header.slice(start, end);
					if (code === 44) {
						push(offers, name, params);
						params = Object.create(null);
					} else extensionName = name;
					start = end = -1;
				} else throw new SyntaxError(`Unexpected character at index ${i}`);
			} else if (paramName === void 0) {
				if (end === -1 && tokenChars[code] === 1) {
					if (start === -1) start = i;
				} else if (code === 32 || code === 9) {
					if (end === -1 && start !== -1) end = i;
				} else if (code === 59 || code === 44) {
					if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
					if (end === -1) end = i;
					push(params, header.slice(start, end), true);
					if (code === 44) {
						push(offers, extensionName, params);
						params = Object.create(null);
						extensionName = void 0;
					}
					start = end = -1;
				} else if (code === 61 && start !== -1 && end === -1) {
					paramName = header.slice(start, i);
					start = end = -1;
				} else throw new SyntaxError(`Unexpected character at index ${i}`);
			} else if (isEscaping) {
				if (tokenChars[code] !== 1) throw new SyntaxError(`Unexpected character at index ${i}`);
				if (start === -1) start = i;
				else if (!mustUnescape) mustUnescape = true;
				isEscaping = false;
			} else if (inQuotes) {
				if (tokenChars[code] === 1) {
					if (start === -1) start = i;
				} else if (code === 34 && start !== -1) {
					inQuotes = false;
					end = i;
				} else if (code === 92) isEscaping = true;
				else throw new SyntaxError(`Unexpected character at index ${i}`);
			} else if (code === 34 && header.charCodeAt(i - 1) === 61) inQuotes = true;
			else if (end === -1 && tokenChars[code] === 1) {
				if (start === -1) start = i;
			} else if (start !== -1 && (code === 32 || code === 9)) {
				if (end === -1) end = i;
			} else if (code === 59 || code === 44) {
				if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
				if (end === -1) end = i;
				let value = header.slice(start, end);
				if (mustUnescape) {
					value = value.replace(/\\/g, "");
					mustUnescape = false;
				}
				push(params, paramName, value);
				if (code === 44) {
					push(offers, extensionName, params);
					params = Object.create(null);
					extensionName = void 0;
				}
				paramName = void 0;
				start = end = -1;
			} else throw new SyntaxError(`Unexpected character at index ${i}`);
		}
		if (start === -1 || inQuotes || code === 32 || code === 9) throw new SyntaxError("Unexpected end of input");
		if (end === -1) end = i;
		const token = header.slice(start, end);
		if (extensionName === void 0) push(offers, token, params);
		else {
			if (paramName === void 0) push(params, token, true);
			else if (mustUnescape) push(params, paramName, token.replace(/\\/g, ""));
			else push(params, paramName, token);
			push(offers, extensionName, params);
		}
		return offers;
	}
	/**
	* Builds the `Sec-WebSocket-Extensions` header field value.
	*
	* @param {Object} extensions The map of extensions and parameters to format
	* @return {String} A string representing the given object
	* @public
	*/
	function format(extensions) {
		return Object.keys(extensions).map((extension) => {
			let configurations = extensions[extension];
			if (!Array.isArray(configurations)) configurations = [configurations];
			return configurations.map((params) => {
				return [extension].concat(Object.keys(params).map((k) => {
					let values = params[k];
					if (!Array.isArray(values)) values = [values];
					return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
				})).join("; ");
			}).join(", ");
		}).join(", ");
	}
	module.exports = {
		format,
		parse
	};
}));
// node_modules/ws/lib/websocket.js
var require_websocket = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var EventEmitter = __require("events");
	var https = __require("https");
	var http = __require("http");
	var net = __require("net");
	var querystring = __require("querystring");
	var tls = __require("tls");
	var { randomBytes, createHash } = __require("crypto");
	var { Duplex, Readable } = __require("stream");
	var { URL } = __require("url");
	var PerMessageDeflate = require_permessage_deflate();
	var Receiver = require_receiver();
	var Sender = require_sender();
	var { isBlob } = require_validation();
	var { BINARY_TYPES, CLOSE_TIMEOUT, EMPTY_BUFFER, GUID, kForOnEventAttribute, kListener, kStatusCode, kWebSocket, NOOP } = require_constants();
	var { EventTarget: { addEventListener, removeEventListener } } = require_event_target();
	var { format, parse } = require_extension();
	var { toBuffer } = require_buffer_util();
	var kAborted = Symbol("kAborted");
	var protocolVersions = [8, 13];
	var readyStates = [
		"CONNECTING",
		"OPEN",
		"CLOSING",
		"CLOSED"
	];
	var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;
	/**
	* Class representing a WebSocket.
	*
	* @extends EventEmitter
	*/
	var WebSocket = class WebSocket extends EventEmitter {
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
			this._readyState = WebSocket.CONNECTING;
			this._receiver = null;
			this._sender = null;
			this._socket = null;
			if (address !== null) {
				this._bufferedAmount = 0;
				this._isServer = false;
				this._redirects = 0;
				if (protocols === void 0) {
					if (!options || options.protocols === void 0) protocols = [];
					else if (Array.isArray(options.protocols)) protocols = options.protocols;
					else protocols = [options.protocols];
				} else if (!Array.isArray(protocols)) {
					if (typeof protocols === "object" && protocols !== null) {
						options = protocols;
						if (options.protocols === void 0) protocols = [];
						else if (Array.isArray(options.protocols)) protocols = options.protocols;
						else protocols = [options.protocols];
					} else protocols = [protocols];
				}
				options = initAsClient(this, address, protocols, options);
			} else this._isServer = true;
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
			if (socket.setTimeout) socket.setTimeout(0);
			if (socket.setNoDelay) socket.setNoDelay();
			if (head.length > 0) socket.unshift(head);
			socket.on("close", socketOnClose);
			socket.on("data", socketOnData);
			socket.on("end", socketOnEnd);
			socket.on("error", socketOnError);
			this._readyState = WebSocket.OPEN;
			this.emit("open");
		}
		/**
		* Emit the `'close'` event.
		*
		* @private
		*/
		emitClose() {
			if (!this._socket) {
				this._readyState = WebSocket.CLOSED;
				this.emit("close", this._closeCode, this._closeMessage);
				return;
			}
			if (this._extensions[PerMessageDeflate.extensionName]) this._extensions[PerMessageDeflate.extensionName].cleanup();
			this._receiver.removeAllListeners();
			this._readyState = WebSocket.CLOSED;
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
			if (this.readyState === WebSocket.CLOSED) return;
			if (this.readyState === WebSocket.CONNECTING) {
				abortHandshake(this, this._req, "WebSocket was closed before the connection was established");
				return;
			}
			if (this.readyState === WebSocket.CLOSING) {
				if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) this._socket.end();
				return;
			}
			this._sender.close(code, data, !this._isServer, (err) => {
				if (err) return;
				this._closeFrameSent = true;
				if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) this._socket.end();
			});
			this._readyState = WebSocket.CLOSING;
			setCloseTimer(this);
		}
		/**
		* Pause the socket.
		*
		* @public
		*/
		pause() {
			if (this.readyState === WebSocket.CONNECTING || this.readyState === WebSocket.CLOSED) return;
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
			if (this.readyState === WebSocket.CONNECTING) throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
			if (typeof data === "function") {
				cb = data;
				data = mask = void 0;
			} else if (typeof mask === "function") {
				cb = mask;
				mask = void 0;
			}
			if (typeof data === "number") data = data.toString();
			if (this.readyState !== WebSocket.OPEN) {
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
			if (this.readyState === WebSocket.CONNECTING) throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
			if (typeof data === "function") {
				cb = data;
				data = mask = void 0;
			} else if (typeof mask === "function") {
				cb = mask;
				mask = void 0;
			}
			if (typeof data === "number") data = data.toString();
			if (this.readyState !== WebSocket.OPEN) {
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
			if (this.readyState === WebSocket.CONNECTING || this.readyState === WebSocket.CLOSED) return;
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
			if (this.readyState === WebSocket.CONNECTING) throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
			if (typeof options === "function") {
				cb = options;
				options = {};
			}
			if (typeof data === "number") data = data.toString();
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
			if (!this._extensions[PerMessageDeflate.extensionName]) opts.compress = false;
			this._sender.send(data || EMPTY_BUFFER, opts, cb);
		}
		/**
		* Forcibly close the connection.
		*
		* @public
		*/
		terminate() {
			if (this.readyState === WebSocket.CLOSED) return;
			if (this.readyState === WebSocket.CONNECTING) {
				abortHandshake(this, this._req, "WebSocket was closed before the connection was established");
				return;
			}
			if (this._socket) {
				this._readyState = WebSocket.CLOSING;
				this._socket.destroy();
			}
		}
	};
	/**
	* @constant {Number} CONNECTING
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "CONNECTING", {
		enumerable: true,
		value: readyStates.indexOf("CONNECTING")
	});
	/**
	* @constant {Number} CONNECTING
	* @memberof WebSocket.prototype
	*/
	Object.defineProperty(WebSocket.prototype, "CONNECTING", {
		enumerable: true,
		value: readyStates.indexOf("CONNECTING")
	});
	/**
	* @constant {Number} OPEN
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "OPEN", {
		enumerable: true,
		value: readyStates.indexOf("OPEN")
	});
	/**
	* @constant {Number} OPEN
	* @memberof WebSocket.prototype
	*/
	Object.defineProperty(WebSocket.prototype, "OPEN", {
		enumerable: true,
		value: readyStates.indexOf("OPEN")
	});
	/**
	* @constant {Number} CLOSING
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "CLOSING", {
		enumerable: true,
		value: readyStates.indexOf("CLOSING")
	});
	/**
	* @constant {Number} CLOSING
	* @memberof WebSocket.prototype
	*/
	Object.defineProperty(WebSocket.prototype, "CLOSING", {
		enumerable: true,
		value: readyStates.indexOf("CLOSING")
	});
	/**
	* @constant {Number} CLOSED
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "CLOSED", {
		enumerable: true,
		value: readyStates.indexOf("CLOSED")
	});
	/**
	* @constant {Number} CLOSED
	* @memberof WebSocket.prototype
	*/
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
	[
		"open",
		"error",
		"close",
		"message"
	].forEach((method) => {
		Object.defineProperty(WebSocket.prototype, `on${method}`, {
			enumerable: true,
			get() {
				for (const listener of this.listeners(method)) if (listener[kForOnEventAttribute]) return listener[kListener];
				return null;
			},
			set(handler) {
				for (const listener of this.listeners(method)) if (listener[kForOnEventAttribute]) {
					this.removeListener(method, listener);
					break;
				}
				if (typeof handler !== "function") return;
				this.addEventListener(method, handler, { [kForOnEventAttribute]: true });
			}
		});
	});
	WebSocket.prototype.addEventListener = addEventListener;
	WebSocket.prototype.removeEventListener = removeEventListener;
	module.exports = WebSocket;
	/**
	* Initialize a WebSocket client.
	*
	* @param {WebSocket} websocket The client to initialize
	* @param {(String|URL)} address The URL to which to connect
	* @param {Array} protocols The subprotocols
	* @param {Object} [options] Connection options
	* @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether any
	*     of the `'message'`, `'ping'`, and `'pong'` events can be emitted multiple
	*     times in the same tick
	* @param {Boolean} [options.autoPong=true] Specifies whether or not to
	*     automatically send a pong in response to a ping
	* @param {Number} [options.closeTimeout=30000] Duration in milliseconds to wait
	*     for the closing handshake to finish after `websocket.close()` is called
	* @param {Function} [options.finishRequest] A function which can be used to
	*     customize the headers of each http request before it is sent
	* @param {Boolean} [options.followRedirects=false] Whether or not to follow
	*     redirects
	* @param {Function} [options.generateMask] The function used to generate the
	*     masking key
	* @param {Number} [options.handshakeTimeout] Timeout in milliseconds for the
	*     handshake request
	* @param {Number} [options.maxBufferedChunks=262144] The maximum number of
	*     buffered data chunks
	* @param {Number} [options.maxFragments=16384] The maximum number of message
	*     fragments
	* @param {Number} [options.maxPayload=104857600] The maximum allowed message
	*     size
	* @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
	*     pending automatic pongs
	* @param {Number} [options.maxRedirects=10] The maximum number of redirects
	*     allowed
	* @param {String} [options.origin] Value of the `Origin` or
	*     `Sec-WebSocket-Origin` header
	* @param {(Boolean|Object)} [options.perMessageDeflate=true] Enable/disable
	*     permessage-deflate
	* @param {Number} [options.protocolVersion=13] Value of the
	*     `Sec-WebSocket-Version` header
	* @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
	*     not to skip UTF-8 validation for text and close messages
	* @return {Object} The resolved options object used for initialization
	* @private
	*/
	function initAsClient(websocket, address, protocols, options) {
		const opts = {
			allowSynchronousEvents: true,
			autoPong: true,
			closeTimeout: CLOSE_TIMEOUT,
			protocolVersion: protocolVersions[1],
			maxBufferedChunks: 262144,
			maxFragments: 16384,
			maxPayload: 0x6400000,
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
		if (!protocolVersions.includes(opts.protocolVersion)) throw new RangeError(`Unsupported protocol version: ${opts.protocolVersion} (supported versions: ${protocolVersions.join(", ")})`);
		let parsedUrl;
		if (address instanceof URL) parsedUrl = address;
		else try {
			parsedUrl = new URL(address);
		} catch {
			throw new SyntaxError(`Invalid URL: ${address}`);
		}
		if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
			parsedUrl = new URL(parsedUrl);
			parsedUrl.protocol = parsedUrl.protocol === "http:" ? "ws:" : "wss:";
		}
		websocket._url = parsedUrl.href;
		const isSecure = parsedUrl.protocol === "wss:";
		const isIpcUrl = parsedUrl.protocol === "ws+unix:";
		let invalidUrlMessage;
		if (parsedUrl.protocol !== "ws:" && !isSecure && !isIpcUrl) invalidUrlMessage = "The URL's protocol must be one of \"ws:\", \"wss:\", \"http:\", \"https:\", or \"ws+unix:\"";
		else if (isIpcUrl && !parsedUrl.pathname) invalidUrlMessage = "The URL's pathname is empty";
		else if (parsedUrl.hash) invalidUrlMessage = "The URL contains a fragment identifier";
		if (invalidUrlMessage) {
			const err = new SyntaxError(invalidUrlMessage);
			if (websocket._redirects === 0) throw err;
			else {
				emitErrorAndClose(websocket, err);
				return;
			}
		}
		const defaultPort = isSecure ? 443 : 80;
		const key = randomBytes(16).toString("base64");
		const request = isSecure ? https.request : http.request;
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
			perMessageDeflate = new PerMessageDeflate({
				...opts.perMessageDeflate,
				isServer: false,
				maxPayload: opts.maxPayload
			});
			opts.headers["Sec-WebSocket-Extensions"] = format({ [PerMessageDeflate.extensionName]: perMessageDeflate.offer() });
		}
		if (protocols.length) {
			for (const protocol of protocols) {
				if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) throw new SyntaxError("An invalid or duplicated subprotocol was specified");
				protocolSet.add(protocol);
			}
			opts.headers["Sec-WebSocket-Protocol"] = protocols.join(",");
		}
		if (opts.origin) {
			if (opts.protocolVersion < 13) opts.headers["Sec-WebSocket-Origin"] = opts.origin;
			else opts.headers.Origin = opts.origin;
		}
		if (parsedUrl.username || parsedUrl.password) opts.auth = `${querystring.unescape(parsedUrl.username)}:${querystring.unescape(parsedUrl.password)}`;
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
				options = {
					...options,
					headers: {}
				};
				if (headers) for (const [key, value] of Object.entries(headers)) options.headers[key.toLowerCase()] = value;
			} else if (websocket.listenerCount("redirect") === 0) {
				const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
				if (!isSameHost || websocket._originalSecure && !isSecure) {
					delete opts.headers.authorization;
					delete opts.headers.cookie;
					if (!isSameHost) delete opts.headers.host;
					opts.auth = void 0;
				}
			}
			if (opts.auth && !options.headers.authorization) options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
			try {
				req = websocket._req = request(opts);
			} catch (err) {
				if (websocket._redirects === 0) throw err;
				emitErrorAndClose(websocket, err);
				return;
			}
			if (websocket._redirects) websocket.emit("redirect", websocket.url, req);
		} else req = websocket._req = request(opts);
		if (opts.timeout) req.on("timeout", () => {
			abortHandshake(websocket, req, "Opening handshake has timed out");
		});
		req.on("error", (err) => {
			if (req === null || req[kAborted]) return;
			req = websocket._req = null;
			emitErrorAndClose(websocket, err);
		});
		req.on("information", (info) => {
			if (req[kAborted]) return;
			abortHandshake(websocket, req, `Unexpected server response: ${info.statusCode}`);
		});
		req.on("response", (res) => {
			if (req[kAborted]) return;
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
					addr = new URL(location, address);
				} catch (e) {
					emitErrorAndClose(websocket, /* @__PURE__ */ new SyntaxError(`Invalid URL: ${location}`));
					return;
				}
				initAsClient(websocket, addr, protocols, options);
			} else if (!websocket.emit("unexpected-response", req, res)) abortHandshake(websocket, req, `Unexpected server response: ${res.statusCode}`);
		});
		req.on("upgrade", (res, socket, head) => {
			if (req[kAborted]) return;
			websocket.emit("upgrade", res);
			if (websocket.readyState !== WebSocket.CONNECTING) return;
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
				if (!protocolSet.size) protError = "Server sent a subprotocol but none was requested";
				else if (!protocolSet.has(serverProt)) protError = "Server sent an invalid subprotocol";
			} else if (protocolSet.size) protError = "Server sent no subprotocol";
			if (protError) {
				abortHandshake(websocket, socket, protError);
				return;
			}
			if (serverProt) websocket._protocol = serverProt;
			const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
			if (secWebSocketExtensions !== void 0) {
				if (!perMessageDeflate) {
					abortHandshake(websocket, socket, "Server sent a Sec-WebSocket-Extensions header but no extension was requested");
					return;
				}
				let extensions;
				try {
					extensions = parse(secWebSocketExtensions);
				} catch (err) {
					abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Extensions header");
					return;
				}
				const extensionNames = Object.keys(extensions);
				if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate.extensionName) {
					abortHandshake(websocket, socket, "Server indicated an extension that was not requested");
					return;
				}
				try {
					perMessageDeflate.accept(extensions[PerMessageDeflate.extensionName]);
				} catch (err) {
					abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Extensions header");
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
		if (opts.finishRequest) opts.finishRequest(req, websocket);
		else req.end();
		return opts;
	}
	/**
	* Emit the `'error'` and `'close'` events.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @param {Error} err The error to emit
	* @private
	*/
	function emitErrorAndClose(websocket, err) {
		websocket._readyState = WebSocket.CLOSING;
		websocket._errorEmitted = true;
		websocket.emit("error", err);
		websocket.emitClose();
	}
	/**
	* Create a `net.Socket` and initiate a connection.
	*
	* @param {Object} options Connection options
	* @return {net.Socket} The newly created socket used to start the connection
	* @private
	*/
	function netConnect(options) {
		options.path = options.socketPath;
		return net.connect(options);
	}
	/**
	* Create a `tls.TLSSocket` and initiate a connection.
	*
	* @param {Object} options Connection options
	* @return {tls.TLSSocket} The newly created socket used to start the connection
	* @private
	*/
	function tlsConnect(options) {
		options.path = void 0;
		if (!options.servername && options.servername !== "") options.servername = net.isIP(options.host) ? "" : options.host;
		return tls.connect(options);
	}
	/**
	* Abort the handshake and emit an error.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @param {(http.ClientRequest|net.Socket|tls.Socket)} stream The request to
	*     abort or the socket to destroy
	* @param {String} message The error message
	* @private
	*/
	function abortHandshake(websocket, stream, message) {
		websocket._readyState = WebSocket.CLOSING;
		const err = new Error(message);
		Error.captureStackTrace(err, abortHandshake);
		if (stream.setHeader) {
			stream[kAborted] = true;
			stream.abort();
			if (stream.socket && !stream.socket.destroyed) stream.socket.destroy();
			process.nextTick(emitErrorAndClose, websocket, err);
		} else {
			stream.destroy(err);
			stream.once("error", websocket.emit.bind(websocket, "error"));
			stream.once("close", websocket.emitClose.bind(websocket));
		}
	}
	/**
	* Handle cases where the `ping()`, `pong()`, or `send()` methods are called
	* when the `readyState` attribute is `CLOSING` or `CLOSED`.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @param {*} [data] The data to send
	* @param {Function} [cb] Callback
	* @private
	*/
	function sendAfterClose(websocket, data, cb) {
		if (data) {
			const length = isBlob(data) ? data.size : toBuffer(data).length;
			if (websocket._socket) websocket._sender._bufferedBytes += length;
			else websocket._bufferedAmount += length;
		}
		if (cb) {
			const err = /* @__PURE__ */ new Error(`WebSocket is not open: readyState ${websocket.readyState} (${readyStates[websocket.readyState]})`);
			process.nextTick(cb, err);
		}
	}
	/**
	* The listener of the `Receiver` `'conclude'` event.
	*
	* @param {Number} code The status code
	* @param {Buffer} reason The reason for closing
	* @private
	*/
	function receiverOnConclude(code, reason) {
		const websocket = this[kWebSocket];
		websocket._closeFrameReceived = true;
		websocket._closeCode = code;
		if (reason.length === 0) websocket._closeMessage = EMPTY_BUFFER;
		else {
			websocket._closeMessage = Buffer.allocUnsafeSlow(reason.length);
			websocket._closeMessage.set(reason);
		}
		if (websocket._socket[kWebSocket] === void 0) return;
		websocket._socket.removeListener("data", socketOnData);
		process.nextTick(resume, websocket._socket);
		if (code === 1005) websocket.close();
		else websocket.close(code, reason);
	}
	/**
	* The listener of the `Receiver` `'drain'` event.
	*
	* @private
	*/
	function receiverOnDrain() {
		const websocket = this[kWebSocket];
		if (!websocket.isPaused) websocket._socket.resume();
	}
	/**
	* The listener of the `Receiver` `'error'` event.
	*
	* @param {(RangeError|Error)} err The emitted error
	* @private
	*/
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
	/**
	* The listener of the `Receiver` `'finish'` event.
	*
	* @private
	*/
	function receiverOnFinish() {
		this[kWebSocket].emitClose();
	}
	/**
	* The listener of the `Receiver` `'message'` event.
	*
	* @param {Buffer|ArrayBuffer|Buffer[])} data The message
	* @param {Boolean} isBinary Specifies whether the message is binary or not
	* @private
	*/
	function receiverOnMessage(data, isBinary) {
		this[kWebSocket].emit("message", data, isBinary);
	}
	/**
	* The listener of the `Receiver` `'ping'` event.
	*
	* @param {Buffer} data The data included in the ping frame
	* @private
	*/
	function receiverOnPing(data) {
		const websocket = this[kWebSocket];
		if (websocket._autoPong && websocket.readyState === WebSocket.OPEN) {
			if (websocket._maxPendingAutoPongs > 0 && websocket._pendingAutoPongs >= websocket._maxPendingAutoPongs) websocket.terminate();
			else {
				websocket._pendingAutoPongs++;
				websocket.pong(data, !this._isServer, websocket._autoPongComplete);
			}
		}
		websocket.emit("ping", data);
	}
	/**
	* The callback for automatic pong responses.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @private
	*/
	function autoPongComplete(websocket) {
		websocket._pendingAutoPongs--;
	}
	/**
	* The listener of the `Receiver` `'pong'` event.
	*
	* @param {Buffer} data The data included in the pong frame
	* @private
	*/
	function receiverOnPong(data) {
		this[kWebSocket].emit("pong", data);
	}
	/**
	* Resume a readable stream
	*
	* @param {Readable} stream The readable stream
	* @private
	*/
	function resume(stream) {
		stream.resume();
	}
	/**
	* The `Sender` error event handler.
	*
	* @param {Error} err The error
	* @private
	*/
	function senderOnError(err) {
		const websocket = this[kWebSocket];
		if (websocket.readyState === WebSocket.CLOSED) return;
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
	/**
	* Set a timer to destroy the underlying raw socket of a WebSocket.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @private
	*/
	function setCloseTimer(websocket) {
		websocket._closeTimer = setTimeout(websocket._socket.destroy.bind(websocket._socket), websocket._closeTimeout);
	}
	/**
	* The listener of the socket `'close'` event.
	*
	* @private
	*/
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
		this[kWebSocket] = void 0;
		clearTimeout(websocket._closeTimer);
		if (websocket._receiver._writableState.finished || websocket._receiver._writableState.errorEmitted) websocket.emitClose();
		else {
			websocket._receiver.on("error", receiverOnFinish);
			websocket._receiver.on("finish", receiverOnFinish);
		}
	}
	/**
	* The listener of the socket `'data'` event.
	*
	* @param {Buffer} chunk A chunk of data
	* @private
	*/
	function socketOnData(chunk) {
		if (!this[kWebSocket]._receiver.write(chunk)) this.pause();
	}
	/**
	* The listener of the socket `'end'` event.
	*
	* @private
	*/
	function socketOnEnd() {
		const websocket = this[kWebSocket];
		websocket._readyState = WebSocket.CLOSING;
		websocket._receiver.end();
		this.end();
	}
	/**
	* The listener of the socket `'error'` event.
	*
	* @private
	*/
	function socketOnError() {
		const websocket = this[kWebSocket];
		this.removeListener("error", socketOnError);
		this.on("error", NOOP);
		if (websocket) {
			websocket._readyState = WebSocket.CLOSING;
			this.destroy();
		}
	}
}));
// node_modules/ws/lib/stream.js
var require_stream = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	require_websocket();
	var { Duplex } = __require("stream");
	/**
	* Emits the `'close'` event on a stream.
	*
	* @param {Duplex} stream The stream.
	* @private
	*/
	function emitClose(stream) {
		stream.emit("close");
	}
	/**
	* The listener of the `'end'` event.
	*
	* @private
	*/
	function duplexOnEnd() {
		if (!this.destroyed && this._writableState.finished) this.destroy();
	}
	/**
	* The listener of the `'error'` event.
	*
	* @param {Error} err The error
	* @private
	*/
	function duplexOnError(err) {
		this.removeListener("error", duplexOnError);
		this.destroy();
		if (this.listenerCount("error") === 0) this.emit("error", err);
	}
	/**
	* Wraps a `WebSocket` in a duplex stream.
	*
	* @param {WebSocket} ws The `WebSocket` to wrap
	* @param {Object} [options] The options for the `Duplex` constructor
	* @return {Duplex} The duplex stream
	* @public
	*/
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
			ws.once("error", function error(err) {
				called = true;
				callback(err);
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
	module.exports = createWebSocketStream;
}));
// node_modules/ws/lib/subprotocol.js
var require_subprotocol = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { tokenChars } = require_validation();
	/**
	* Parses the `Sec-WebSocket-Protocol` header into a set of subprotocol names.
	*
	* @param {String} header The field value of the header
	* @return {Set} The subprotocol names
	* @public
	*/
	function parse(header) {
		const protocols = /* @__PURE__ */ new Set();
		let start = -1;
		let end = -1;
		let i = 0;
		for (; i < header.length; i++) {
			const code = header.charCodeAt(i);
			if (end === -1 && tokenChars[code] === 1) {
				if (start === -1) start = i;
			} else if (i !== 0 && (code === 32 || code === 9)) {
				if (end === -1 && start !== -1) end = i;
			} else if (code === 44) {
				if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
				if (end === -1) end = i;
				const protocol = header.slice(start, end);
				if (protocols.has(protocol)) throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
				protocols.add(protocol);
				start = end = -1;
			} else throw new SyntaxError(`Unexpected character at index ${i}`);
		}
		if (start === -1 || end !== -1) throw new SyntaxError("Unexpected end of input");
		const protocol = header.slice(start, i);
		if (protocols.has(protocol)) throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
		protocols.add(protocol);
		return protocols;
	}
	module.exports = { parse };
}));
// node_modules/ws/lib/websocket-server.js
var require_websocket_server = /* @__PURE__ */ __commonJSMin(((exports, module) => {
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
	/**
	* Class representing a WebSocket server.
	*
	* @extends EventEmitter
	*/
	var WebSocketServer = class extends EventEmitter {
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
				maxBufferedChunks: 262144,
				maxFragments: 16384,
				maxPayload: 0x6400000,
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
			if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) throw new TypeError("One and only one of the \"port\", \"server\", or \"noServer\" options must be specified");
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
			} else if (options.server) this._server = options.server;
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
			if (this.options.noServer) throw new Error("The server is operating in \"noServer\" mode");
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
				if (cb) this.once("close", () => {
					cb(/* @__PURE__ */ new Error("The server is not running"));
				});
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
					if (!this.clients.size) process.nextTick(emitClose, this);
					else this._shouldEmitClose = true;
				} else process.nextTick(emitClose, this);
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
				if ((index !== -1 ? req.url.slice(0, index) : req.url) !== this.options.path) return false;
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
				abortHandshakeOrEmitwsClientError(this, req, socket, 405, "Invalid HTTP method", { Allow: "GET" });
				return;
			}
			if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Invalid Upgrade header");
				return;
			}
			if (key === void 0 || !keyRegex.test(key)) {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Missing or invalid Sec-WebSocket-Key header");
				return;
			}
			if (version !== "13" && version !== "8") {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Missing or invalid Sec-WebSocket-Version header", { "Sec-WebSocket-Version": "13, 8" });
				return;
			}
			if (!this.shouldHandle(req)) {
				abortHandshake(socket, 400);
				return;
			}
			const secWebSocketProtocol = req.headers["sec-websocket-protocol"];
			let protocols = /* @__PURE__ */ new Set();
			if (secWebSocketProtocol !== void 0) try {
				protocols = subprotocol.parse(secWebSocketProtocol);
			} catch (err) {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Invalid Sec-WebSocket-Protocol header");
				return;
			}
			const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
			const extensions = {};
			if (this.options.perMessageDeflate && secWebSocketExtensions !== void 0) {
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
					abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Invalid or unacceptable Sec-WebSocket-Extensions header");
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
						if (!verified) return abortHandshake(socket, code || 401, message, headers);
						this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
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
			if (socket[kWebSocket]) throw new Error("server.handleUpgrade() was called more than once with the same socket, possibly due to a misconfiguration");
			if (this._state > RUNNING) return abortHandshake(socket, 503);
			const headers = [
				"HTTP/1.1 101 Switching Protocols",
				"Upgrade: websocket",
				"Connection: Upgrade",
				`Sec-WebSocket-Accept: ${createHash("sha1").update(key + GUID).digest("base64")}`
			];
			const ws = new this.options.WebSocket(null, void 0, this.options);
			if (protocols.size) {
				const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
				if (protocol) {
					headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
					ws._protocol = protocol;
				}
			}
			if (extensions[PerMessageDeflate.extensionName]) {
				const params = extensions[PerMessageDeflate.extensionName].params;
				const value = extension.format({ [PerMessageDeflate.extensionName]: [params] });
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
					if (this._shouldEmitClose && !this.clients.size) process.nextTick(emitClose, this);
				});
			}
			cb(ws, req);
		}
	};
	module.exports = WebSocketServer;
	/**
	* Add event listeners on an `EventEmitter` using a map of <event, listener>
	* pairs.
	*
	* @param {EventEmitter} server The event emitter
	* @param {Object.<String, Function>} map The listeners to add
	* @return {Function} A function that will remove the added listeners when
	*     called
	* @private
	*/
	function addListeners(server, map) {
		for (const event of Object.keys(map)) server.on(event, map[event]);
		return function removeListeners() {
			for (const event of Object.keys(map)) server.removeListener(event, map[event]);
		};
	}
	/**
	* Emit a `'close'` event on an `EventEmitter`.
	*
	* @param {EventEmitter} server The event emitter
	* @private
	*/
	function emitClose(server) {
		server._state = CLOSED;
		server.emit("close");
	}
	/**
	* Handle socket errors.
	*
	* @private
	*/
	function socketOnError() {
		this.destroy();
	}
	/**
	* Close the connection when preconditions are not fulfilled.
	*
	* @param {Duplex} socket The socket of the upgrade request
	* @param {Number} code The HTTP response status code
	* @param {String} [message] The HTTP response body
	* @param {Object} [headers] Additional HTTP response headers
	* @private
	*/
	function abortHandshake(socket, code, message, headers) {
		message = message || http.STATUS_CODES[code];
		headers = {
			Connection: "close",
			"Content-Type": "text/html",
			"Content-Length": Buffer.byteLength(message),
			...headers
		};
		socket.once("finish", socket.destroy);
		socket.end(`HTTP/1.1 ${code} ${http.STATUS_CODES[code]}\r\n` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message);
	}
	/**
	* Emit a `'wsClientError'` event on a `WebSocketServer` if there is at least
	* one listener for it, otherwise call `abortHandshake()`.
	*
	* @param {WebSocketServer} server The WebSocket server
	* @param {http.IncomingMessage} req The request object
	* @param {Duplex} socket The socket of the upgrade request
	* @param {Number} code The HTTP response status code
	* @param {String} message The HTTP response body
	* @param {Object} [headers] The HTTP response headers
	* @private
	*/
	function abortHandshakeOrEmitwsClientError(server, req, socket, code, message, headers) {
		if (server.listenerCount("wsClientError")) {
			const err = new Error(message);
			Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);
			server.emit("wsClientError", err, socket, req);
		} else abortHandshake(socket, code, message, headers);
	}
}));
require_stream();
require_extension();
require_permessage_deflate();
require_receiver();
require_sender();
require_subprotocol();
require_websocket();
var import_websocket_server = /* @__PURE__ */ __toESM(require_websocket_server(), 1);
// src/game/data/items.ts
var items = {
	coconut: {
		name: "Kokos",
		icon: "🥥",
		category: "food",
		stack: 8,
		restores: {
			hunger: 25,
			thirst: 10
		}
	},
	fish: {
		name: "Ryba",
		icon: "🐟",
		category: "food",
		stack: 6,
		restores: { hunger: 35 },
		spoils: true
	},
	lobster: {
		name: "Homar",
		icon: "🦞",
		category: "food",
		stack: 4,
		restores: { hunger: 20 },
		spoils: true,
		purpose: "Upiecz go na ognisku."
	},
	berries: {
		name: "Jagody",
		icon: "🫐",
		category: "food",
		stack: 12,
		restores: { hunger: 15 },
		spoils: true
	},
	water: {
		name: "Woda pitna",
		icon: "💧",
		category: "food",
		stack: 5,
		restores: { thirst: 50 }
	},
	meat: {
		name: "Surowe mięso",
		icon: "🥩",
		category: "food",
		stack: 6,
		restores: { hunger: 18 },
		spoils: true
	},
	roastMeat: {
		name: "Pieczone mięso",
		icon: "🍗",
		category: "food",
		stack: 8,
		restores: {
			hunger: 40,
			health: 5
		}
	},
	skewers: {
		name: "Szaszłyki",
		icon: "🍢",
		category: "food",
		stack: 8,
		restores: {
			hunger: 34,
			health: 6
		},
		hearty: 120
	},
	cookedFish: {
		name: "Gotowana ryba",
		icon: "🍖",
		category: "food",
		stack: 8,
		restores: {
			hunger: 60,
			health: 5
		}
	},
	cookedLobster: {
		name: "Pieczony homar",
		icon: "🍤",
		category: "food",
		stack: 6,
		restores: {
			hunger: 72,
			health: 8
		}
	},
	cannedFood: {
		name: "Konserwa",
		icon: "🥫",
		category: "food",
		stack: 8,
		restores: { hunger: 50 }
	},
	banana: {
		name: "Banan",
		icon: "🍌",
		category: "food",
		stack: 12,
		restores: { hunger: 12 },
		spoils: true
	},
	mango: {
		name: "Mango",
		icon: "🥭",
		category: "food",
		stack: 12,
		restores: {
			hunger: 8,
			thirst: 15
		},
		spoils: true
	},
	pineapple: {
		name: "Ananas",
		icon: "🍍",
		category: "food",
		stack: 8,
		restores: {
			hunger: 10,
			thirst: 20
		},
		spoils: true
	},
	rawWater: {
		name: "Woda surowa",
		icon: "🚰",
		category: "food",
		stack: 5,
		restores: { thirst: 25 },
		purpose: "Przegotowana przy ognisku poi dwa razy lepiej."
	},
	driedFruit: {
		name: "Suszone owoce",
		icon: "🌰",
		category: "food",
		stack: 16,
		restores: { hunger: 14 },
		purpose: "Lekki zapas, nie psuje się."
	},
	smokedFish: {
		name: "Wędzona ryba",
		icon: "🥓",
		category: "food",
		stack: 12,
		restores: {
			hunger: 70,
			health: 5
		},
		purpose: "Najlepszy zapas na drogę."
	},
	smokedMeat: {
		name: "Wędzone mięso",
		icon: "🍢",
		category: "food",
		stack: 12,
		restores: {
			hunger: 46,
			health: 5
		},
		purpose: "Dobry zapas na drogę, nie psuje się."
	},
	cornBread: {
		name: "Chleb kukurydziany",
		icon: "🍞",
		category: "food",
		stack: 12,
		restores: { hunger: 26 },
		purpose: "Nie psuje się."
	},
	roast: {
		name: "Pieczeń z batatami",
		icon: "🍛",
		category: "food",
		stack: 6,
		restores: {
			hunger: 42,
			health: 6
		},
		hearty: 200,
		spoils: true
	},
	fruitSalad: {
		name: "Sałatka owocowa",
		icon: "🥗",
		category: "food",
		stack: 6,
		restores: {
			hunger: 25,
			thirst: 25
		},
		spoils: true
	},
	stew: {
		name: "Gulasz rybny",
		icon: "🍲",
		category: "food",
		stack: 6,
		restores: {
			hunger: 55,
			thirst: 20,
			health: 8
		},
		hearty: 180,
		spoils: true
	},
	compote: {
		name: "Kompot",
		icon: "🧃",
		category: "food",
		stack: 6,
		restores: { thirst: 60 },
		purpose: "Nie psuje się."
	},
	bakedPotato: {
		name: "Pieczony batat",
		icon: "🥔",
		category: "food",
		stack: 8,
		restores: { hunger: 28 },
		spoils: true
	},
	roastedCorn: {
		name: "Pieczona kukurydza",
		icon: "🍿",
		category: "food",
		stack: 8,
		restores: { hunger: 24 },
		spoils: true
	},
	soup: {
		name: "Zupa warzywna",
		icon: "🥣",
		category: "food",
		stack: 6,
		restores: {
			hunger: 40,
			thirst: 25,
			health: 4
		},
		hearty: 150,
		spoils: true
	},
	saltedFish: {
		name: "Solona ryba",
		icon: "🐠",
		category: "food",
		stack: 12,
		restores: {
			hunger: 45,
			thirst: -10
		},
		purpose: "Nie psuje się, ale chce się po niej pić."
	},
	saltedMeat: {
		name: "Suszone mięso",
		icon: "🥓",
		category: "food",
		stack: 12,
		restores: {
			hunger: 32,
			thirst: -6
		},
		purpose: "Lekki zapas, nie psuje się."
	},
	jam: {
		name: "Dżem",
		icon: "🍯",
		category: "food",
		stack: 8,
		restores: { hunger: 20 },
		purpose: "Owoce w słoiku, nie psują się."
	},
	pickles: {
		name: "Warzywa w słoiku",
		icon: "🥒",
		category: "food",
		stack: 8,
		restores: { hunger: 24 },
		purpose: "Nie psują się."
	},
	fishSoup: {
		name: "Zupa rybna",
		icon: "🍜",
		category: "food",
		stack: 6,
		restores: {
			hunger: 45,
			thirst: 25,
			health: 6
		},
		hearty: 180,
		spoils: true
	},
	hunterStew: {
		name: "Gulasz myśliwski",
		icon: "🥘",
		category: "food",
		stack: 6,
		restores: {
			hunger: 50,
			thirst: 15,
			health: 10
		},
		hearty: 240,
		spoils: true
	},
	pottedMeal: {
		name: "Danie w słoiku",
		icon: "🏺",
		category: "food",
		stack: 6,
		restores: {
			hunger: 45,
			thirst: 10,
			health: 4
		},
		purpose: "Ugotowane na zapas, nie psuje się."
	},
	mush: {
		name: "Breja",
		icon: "🫕",
		category: "food",
		stack: 6,
		restores: { hunger: 18 },
		spoils: true
	},
	burntMeal: {
		name: "Przypalone resztki",
		icon: "🍘",
		category: "food",
		stack: 6,
		restores: {
			hunger: 8,
			health: -3
		},
		spoils: true
	},
	medkit: {
		name: "Apteczka",
		icon: "🩹",
		category: "food",
		stack: 5,
		restores: { health: 40 },
		cures: ["bleeding", "venom"],
		purpose: "Zatrzymuje krwawienie i jad."
	},
	aloe: {
		name: "Aloes",
		icon: "🌱",
		category: "food",
		stack: 12,
		restores: { health: 4 },
		purpose: "Sam pomaga słabo. Zrób z niego okład albo maść."
	},
	guaco: {
		name: "Guako",
		icon: "🍃",
		category: "material",
		stack: 12,
		purpose: "Zioło na jad z dżungli. Zagotuj je na odtrutkę."
	},
	bandage: {
		name: "Opatrunek",
		icon: "⬜",
		category: "food",
		stack: 8,
		restores: { health: 8 },
		cures: ["bleeding"],
		purpose: "Zatrzymuje krwawienie."
	},
	poultice: {
		name: "Okład z aloesu",
		icon: "🌿",
		category: "food",
		stack: 6,
		restores: { health: 16 },
		cures: ["bleeding"],
		purpose: "Zatrzymuje krwawienie."
	},
	salve: {
		name: "Maść na rany",
		icon: "🏺",
		category: "food",
		stack: 6,
		restores: { health: 28 },
		cures: ["bleeding"],
		purpose: "Zatrzymuje krwawienie."
	},
	antidote: {
		name: "Odtrutka",
		icon: "🧪",
		category: "food",
		stack: 6,
		restores: { health: 6 },
		cures: ["venom"],
		purpose: "Zatrzymuje jad węży i pająków."
	},
	pills: {
		name: "Tabletki",
		icon: "⚪",
		category: "food",
		stack: 8,
		restores: { health: 22 },
		purpose: "Uśmierzają ból, ale nie zatrzymują krwawienia ani jadu."
	},
	balm: {
		name: "Balsam szamana",
		icon: "🍶",
		category: "food",
		stack: 4,
		restores: { health: 60 },
		cures: ["bleeding", "venom"],
		purpose: "Najmocniejszy lek. Robią go tylko w osadzie."
	},
	trunk: {
		name: "Pień",
		icon: "🪾",
		category: "material",
		stack: 1,
		heavy: true,
		purpose: "Ze ściętego drzewa. Nosisz go w obu rękach. Siekierą porąbiesz go na patyki, z młotkiem rozłupiesz na kłody, a piłą potniesz na deski."
	},
	wood: {
		name: "Kłoda",
		icon: "🪵",
		category: "material",
		stack: 10,
		purpose: "Rozłupany pień. Na palisadę, części tratwy i deski."
	},
	stick: {
		name: "Patyk",
		icon: "🥢",
		category: "material",
		stack: 20,
		hold: 1,
		strike: 7,
		purpose: "Na uchwyty narzędzi, ognisko i lekkie ściany. Wzięty do ręki nadaje się do rzucania."
	},
	branch: {
		name: "Gałąź",
		icon: "🌱",
		category: "material",
		stack: 20,
		purpose: "Zostaje po ścięciu drzewa. Nożem zrobisz z niej 3 patyki."
	},
	plank: {
		name: "Deska",
		icon: "📏",
		category: "material",
		stack: 20,
		purpose: "Na dom, tratwę i skrzynie."
	},
	fiber: {
		name: "Włókno",
		icon: "🌾",
		category: "material",
		stack: 20,
		purpose: "Z trzech włókien skręcisz sznurek."
	},
	twine: {
		name: "Sznurek",
		icon: "🧵",
		category: "material",
		stack: 10,
		purpose: "Wiąże narzędzia. Z trzech sznurków jest lina."
	},
	vine: {
		name: "Liana",
		icon: "➰",
		category: "material",
		stack: 12,
		purpose: "Z trzech lian jest lina, a z jednej 3 włókna."
	},
	weave: {
		name: "Plecionka",
		icon: "🟩",
		category: "material",
		stack: 10,
		purpose: "Na kosz, plecak i żagiel."
	},
	obsidianBlade: {
		name: "Obsydianowe ostrze",
		icon: "🔸",
		category: "material",
		stack: 20,
		purpose: "Na mocniejszy nóż, siekierę, strzały i maczugę."
	},
	blade: {
		name: "Kamienne ostrze",
		icon: "🔻",
		category: "material",
		stack: 20,
		purpose: "Na nóż i siekierę."
	},
	bamboo: {
		name: "Bambus",
		icon: "🎋",
		category: "material",
		stack: 20,
		purpose: "Na ściany, podłogi i lekki pokład tratwy."
	},
	reed: {
		name: "Trzcina",
		icon: "🎍",
		category: "material",
		stack: 20,
		purpose: "Z czterech trzcin jest plecionka."
	},
	bark: {
		name: "Kora",
		icon: "🟤",
		category: "material",
		stack: 20,
		purpose: "Na rozpałkę. Nożem zrobisz z niej 3 włókna."
	},
	resin: {
		name: "Żywica",
		icon: "🍯",
		category: "material",
		stack: 8,
		purpose: "Dobrze się pali i uszczelnia. Na pochodnie i rurkę do nurkowania."
	},
	clay: {
		name: "Glina",
		icon: "🟠",
		category: "material",
		stack: 12,
		purpose: "Na piec, cegły i naczynia. Kopie się ją łopatą."
	},
	brick: {
		name: "Cegła",
		icon: "🧱",
		category: "material",
		stack: 20,
		purpose: "Na murowany dom, w którym najlepiej się śpi."
	},
	canvas: {
		name: "Płótno",
		icon: "⬜",
		category: "material",
		stack: 10,
		purpose: "Prosto z krosna. Na żagiel, płaszcz i apteczkę."
	},
	charcoal: {
		name: "Węgiel drzewny",
		icon: "⚫",
		category: "material",
		stack: 20,
		purpose: "Oczyszcza wodę w filtrze."
	},
	compost: {
		name: "Kompost",
		icon: "🌑",
		category: "material",
		stack: 10,
		purpose: "Trafia do grządki przy sadzeniu, a rośliny rosną o połowę szybciej."
	},
	sweetPotato: {
		name: "Batat",
		icon: "🍠",
		category: "material",
		stack: 12,
		purpose: "Upiecz go albo posadź w grządce. Nie psuje się."
	},
	corn: {
		name: "Kukurydza",
		icon: "🌽",
		category: "material",
		stack: 12,
		purpose: "Upiecz ją albo posadź w grządce. Nie psuje się."
	},
	scrap: {
		name: "Złom",
		icon: "🔩",
		category: "material",
		stack: 15,
		purpose: "Z dwóch kawałków jest metal. Leży przy wrakach."
	},
	metal: {
		name: "Metal",
		icon: "⬛",
		category: "material",
		stack: 12,
		purpose: "Na gwoździe, blachę i mocne narzędzia."
	},
	nails: {
		name: "Gwoździe",
		icon: "📌",
		category: "material",
		stack: 40,
		purpose: "Na kadłub łodzi, wzmocnioną skrzynię i łóżko."
	},
	sheet: {
		name: "Blacha",
		icon: "🪟",
		category: "material",
		stack: 10,
		purpose: "Na wzmocnioną skrzynię."
	},
	brokenEngine: {
		name: "Uszkodzony silnik",
		icon: "🛞",
		category: "material",
		stack: 1,
		purpose: "Da się go naprawić w kuźni."
	},
	fuel: {
		name: "Kanister paliwa",
		icon: "⛽",
		category: "material",
		stack: 4,
		purpose: "Do silnika tratwy i do generatora w bunkrze. Do silnika wlewa się sam, gdy bak jest pusty."
	},
	crude: {
		name: "Ropa naftowa",
		icon: "🖤",
		category: "material",
		stack: 8,
		purpose: "W rafinerii robi się z niej paliwo."
	},
	wire: {
		name: "Przewód",
		icon: "🔌",
		category: "material",
		stack: 20,
		purpose: "Na panel słoneczny, lampę, pompę, maszt i radiostację."
	},
	cable: {
		name: "Gruby kabel",
		icon: "🧵",
		category: "material",
		stack: 6,
		purpose: "Na maszt radiowy. Skręcisz go z przewodów w warsztacie."
	},
	salt: {
		name: "Sól",
		icon: "🧂",
		category: "material",
		stack: 20,
		purpose: "Z wody morskiej. Solone ryby i mięso się nie psują."
	},
	jar: {
		name: "Gliniany słoik",
		icon: "🫙",
		category: "material",
		stack: 10,
		purpose: "Na dżem, warzywa i gotowe dania na zapas."
	},
	electronics: {
		name: "Elektronika",
		icon: "💾",
		category: "material",
		stack: 6,
		purpose: "Do urządzeń na prąd. Jest w konsolach przy wrakach. Na panel, maszt i radiostację razem trzeba 4."
	},
	brokenPanel: {
		name: "Uszkodzony panel",
		icon: "🔲",
		category: "material",
		stack: 1,
		purpose: "Po naprawie ładuje akumulator w obozie."
	},
	brokenRadio: {
		name: "Uszkodzone radio",
		icon: "📻",
		category: "material",
		stack: 1,
		purpose: "Po naprawie stanie się radiostacją i wezwie ratunek."
	},
	stone: {
		name: "Kamień",
		icon: "🪨",
		category: "material",
		stack: 10,
		hold: 1,
		strike: 9,
		purpose: "Na narzędzia i budowę. Wzięty do ręki nadaje się do rzucania."
	},
	rope: {
		name: "Lina",
		icon: "🪢",
		category: "material",
		stack: 10
	},
	leaf: {
		name: "Liść palmowy",
		icon: "🌿",
		category: "material",
		stack: 20,
		purpose: "Podpałka pod ognisko, pochodnie, dachy i plecionki. Leży pod palmami, a co kilka dni spadają nowe."
	},
	shell: {
		name: "Muszla",
		icon: "🐚",
		category: "material",
		stack: 20
	},
	tar: {
		name: "Smoła",
		icon: "🛢️",
		category: "material",
		stack: 6,
		purpose: "Uszczelnia wzmocniony pokład tratwy. Zrobisz ją też z żywicy w warsztacie."
	},
	boarCarcass: {
		name: "Tusza dzika",
		icon: "🐗",
		category: "material",
		stack: 1,
		heavy: true,
		purpose: "Opraw ją nożem na miejscu albo zanieś do obozu. Do rana się zepsuje."
	},
	jaguarCarcass: {
		name: "Tusza jaguara",
		icon: "🐆",
		category: "material",
		stack: 1,
		heavy: true,
		purpose: "Opraw ją nożem na miejscu albo zanieś do obozu. Do rana się zepsuje."
	},
	crocodileCarcass: {
		name: "Tusza krokodyla",
		icon: "🐊",
		category: "material",
		stack: 1,
		heavy: true,
		purpose: "Opraw ją nożem na miejscu albo zanieś do obozu. Do rana się zepsuje."
	},
	monitorCarcass: {
		name: "Tusza warana",
		icon: "🦎",
		category: "material",
		stack: 1,
		heavy: true,
		purpose: "Opraw ją nożem na miejscu albo zanieś do obozu. Do rana się zepsuje."
	},
	rawHide: {
		name: "Surowa skóra",
		icon: "🦬",
		category: "material",
		stack: 6,
		purpose: "Oczyść ją nożem, zanim zgnije. Po dwóch nocach jest bezużyteczna."
	},
	oldHide: {
		name: "Skóra, która gnije",
		icon: "🦬",
		category: "material",
		stack: 6,
		purpose: "Śmierdzi. Oczyść ją nożem jeszcze dziś, bo rano będzie do wyrzucenia."
	},
	scrapedHide: {
		name: "Oczyszczona skóra",
		icon: "🦬",
		category: "material",
		stack: 6,
		purpose: "Już nie zgnije. Powieś ją na stojaku, a po dwóch suchych dniach będzie gotowa."
	},
	hide: {
		name: "Wyprawiona skóra",
		icon: "🦬",
		category: "material",
		stack: 6,
		purpose: "Na pancerz, czapkę i ubrania. Schnie na stojaku."
	},
	bone: {
		name: "Kość",
		icon: "💀",
		category: "material",
		stack: 10,
		purpose: "Z oprawionych zwierząt. Na igłę."
	},
	sinew: {
		name: "Ścięgno",
		icon: "➰",
		category: "material",
		stack: 10,
		purpose: "Mocna nić do szycia skór."
	},
	thread: {
		name: "Nić",
		icon: "🧵",
		category: "material",
		stack: 20,
		purpose: "Do szycia. Z włókien agawy albo ze ścięgien."
	},
	agave: {
		name: "Liść agawy",
		icon: "🎍",
		category: "material",
		stack: 12,
		purpose: "Z kolca na jego końcu jest igła, a ze środka włókno do szycia. Agawę możesz też posadzić w grządce."
	},
	agaveFiber: {
		name: "Włókno agawy",
		icon: "🌾",
		category: "material",
		stack: 20,
		purpose: "Mocne włókno na nić, sznurek i płótno."
	},
	roller: {
		name: "Bęben z ostrzami",
		icon: "🟤",
		category: "material",
		stack: 2,
		purpose: "Część skrobaka na korbę: zdziera miąższ z liści agawy."
	},
	crank: {
		name: "Korba",
		icon: "🥢",
		category: "material",
		stack: 2,
		purpose: "Część skrobaka na korbę: obraca bęben."
	},
	obsidian: {
		name: "Obsydian",
		icon: "💎",
		category: "material",
		stack: 10,
		purpose: "Odłupiesz z niego najostrzejsze ostrza. Leży po erupcjach, na skałach wulkanu i w świątyniach."
	},
	hardwood: {
		name: "Twarde drewno",
		icon: "🟫",
		category: "material",
		stack: 8,
		purpose: "Wzmacnia pokład tratwy."
	},
	sailcloth: {
		name: "Płótno żaglowe",
		icon: "🏳️",
		category: "material",
		stack: 4,
		purpose: "Na żagle tratwy."
	},
	gold: {
		name: "Złote monety",
		icon: "🪙",
		category: "material",
		stack: 50,
		purpose: "Skarb z zatopionych statków. Zabierz go do domu."
	},
	pearl: {
		name: "Perła",
		icon: "⚪",
		category: "material",
		stack: 20,
		purpose: "Skarb z małży na dnie morza. Zabierz go do domu."
	},
	engine: {
		name: "Silnik",
		icon: "⚙️",
		category: "material",
		stack: 1,
		purpose: "Napędza tratwę mocniej niż żagle, ale potrzebuje paliwa."
	},
	axe: {
		name: "Siekiera",
		icon: "🪓",
		category: "tool",
		stack: 1,
		hold: .85,
		strike: 24,
		swing: .8,
		purpose: "Ścina drzewa i robi deski. Wystarczy mieć ją przy sobie.",
		wear: {
			gather: 4,
			craft: 8,
			hit: 5
		}
	},
	hammer: {
		name: "Młotek",
		icon: "🔨",
		category: "tool",
		stack: 1,
		hold: .9,
		strike: 16,
		purpose: "Potrzebny do budowania domu, tratwy, schronienia i skrzyń.",
		wear: { craft: 2 }
	},
	castNet: {
		name: "Rzutka",
		icon: "🥅",
		category: "tool",
		stack: 1,
		hold: 1,
		wear: { gather: 5 },
		purpose: "Okrągła sieć do rzucania. Nakrywa całą ławicę, więc łapie kilka ryb naraz. Weź ją do ręki, żeby łowić nią zamiast wędką."
	},
	fishingRod: {
		name: "Wędka",
		icon: "🎣",
		category: "tool",
		stack: 1,
		hold: 1,
		wear: { gather: 4 },
		gatherBonus: { chance: { fish: 25 } }
	},
	knife: {
		name: "Nóż",
		icon: "🔪",
		category: "tool",
		stack: 1,
		hold: .9,
		strike: 17,
		swing: .42,
		purpose: "Więcej liści, włókien i lian. Potrzebny przy wielu robotach.",
		wear: {
			gather: 2,
			craft: 3,
			hit: 5
		},
		gatherBonus: { quantity: {
			leafPlant: 1,
			vine: 1,
			fiberPlant: 2
		} }
	},
	lighter: {
		name: "Zapalniczka",
		icon: "🔆",
		category: "tool",
		stack: 1,
		purpose: "Starcza na 20 zapaleń. Działa nawet w burzy.",
		wear: { craft: 5 }
	},
	fireSteel: {
		name: "Krzesiwo",
		icon: "⚡",
		category: "tool",
		stack: 1,
		purpose: "Krzesze iskry. Do każdego zapalenia potrzebna jest hubka.",
		wear: { craft: 4 }
	},
	sharpStick: {
		name: "Zaostrzony patyk",
		icon: "🔺",
		category: "material",
		stack: 10,
		hold: 1,
		strike: 12,
		purpose: "Prosta broń na początek, lepsza niż zwykły patyk, i gotowe pale."
	},
	shavings: {
		name: "Wióry",
		icon: "➰",
		category: "material",
		stack: 20,
		purpose: "Podpałka pod ognisko. Łapią też iskry z krzesiwa."
	},
	tinder: {
		name: "Hubka",
		icon: "🟤",
		category: "material",
		stack: 10,
		purpose: "Łapie iskry z krzesiwa. Nadaje się też na podpałkę."
	},
	matches: {
		name: "Zapałki",
		icon: "💥",
		category: "material",
		stack: 10,
		purpose: "Jedna zapałka to jedno zapalenie. Działają nawet w burzy."
	},
	shellBlade: {
		name: "Ostrze z muszli",
		icon: "🐚",
		category: "tool",
		stack: 5,
		hold: .97,
		strike: 13,
		swing: .42,
		purpose: "Zastępuje nóż przy jednej robocie, a potem pęka."
	},
	torch: {
		name: "Pochodnia",
		icon: "🔥",
		category: "tool",
		stack: 6,
		hold: "light",
		purpose: "Trzymana w ręce świeci w ciemności: nocą, w jaskiniach i ruinach. Zapala się od ogniska, innej pochodni, zapalniczki, zapałek, krzesiwa albo dwóch patyków. Woda ją gasi. Rzucona pali się na ziemi i odstrasza zwierzęta."
	},
	stickSpear: {
		name: "Zaostrzony kij",
		icon: "🔱",
		category: "tool",
		stack: 1,
		hold: .7,
		strike: 20,
		swing: .65,
		lunge: .35,
		wear: { hit: 13 },
		purpose: "Najprostsza włócznia: krótka, ale szybka. Można nią dźgać i rzucać."
	},
	bambooSpear: {
		name: "Bambusowa włócznia",
		icon: "🔱",
		category: "tool",
		stack: 1,
		hold: .6,
		strike: 25,
		swing: .8,
		lunge: .9,
		wear: { hit: 12 },
		purpose: "Długa, więc sięga najdalej. Można nią dźgać i rzucać."
	},
	spear: {
		name: "Włócznia",
		icon: "🔱",
		category: "tool",
		stack: 1,
		hold: .5,
		strike: 32,
		swing: .75,
		lunge: .6,
		wear: { hit: 10 },
		purpose: "Trzymana w ręce o połowę zmniejsza rany od zwierząt i najmocniej uderza. Można nią też rzucić."
	},
	bow: {
		name: "Łuk",
		icon: "🏹",
		category: "tool",
		stack: 1,
		hold: .95,
		purpose: "Przytrzymaj przycisk, żeby naciągnąć cięciwę. Potrzebuje strzał."
	},
	obsidianClub: {
		name: "Maczuga z obsydianem",
		icon: "🪥",
		category: "tool",
		stack: 1,
		hold: .7,
		strike: 46,
		swing: .95,
		lunge: .2,
		wear: { hit: 3 },
		purpose: "Drewniana maczuga z ostrzami po bokach. Bije najmocniej ze wszystkich broni do ręki."
	},
	arrow: {
		name: "Strzała",
		icon: "➶",
		category: "tool",
		stack: 20,
		purpose: "Do łuku. Podnieś ją i użyj znowu, wytrzyma kilka strzałów."
	},
	crossbow: {
		name: "Kusza",
		icon: "🎯",
		category: "tool",
		stack: 1,
		hold: .9,
		purpose: "Strzela zawsze z pełną siłą, ale długo się ładuje. Potrzebuje bełtów."
	},
	obsidianArrow: {
		name: "Strzała z obsydianem",
		icon: "🪃",
		category: "tool",
		stack: 20,
		purpose: "Do łuku. Rani dużo mocniej niż zwykła i wytrzymuje więcej strzałów. Łuk bierze ją pierwszą."
	},
	bolt: {
		name: "Bełt",
		icon: "📌",
		category: "tool",
		stack: 20,
		purpose: "Do kuszy. Podnieś go i użyj znowu, wytrzyma kilka strzałów."
	},
	harpoon: {
		name: "Harpun",
		icon: "🪝",
		category: "tool",
		stack: 1,
		hold: .6,
		strike: 28,
		swing: .85,
		lunge: .5,
		wear: { hit: 6 },
		purpose: "Działa też w wodzie. Jest na linie, więc po rzucie zawsze wraca."
	},
	speargun: {
		name: "Podwodna kusza",
		icon: "🤿",
		category: "tool",
		stack: 1,
		hold: .8,
		wear: { hit: 4 },
		purpose: "Strzela w wodzie dalej i mocniej niż harpun, ale długo się ładuje. Grot jest na lince."
	},
	flashlight: {
		name: "Latarka",
		icon: "🔦",
		category: "tool",
		stack: 1,
		hold: "light",
		purpose: "Trzymana w ręce świeci w ciemności, także pod wodą. Potrzebuje baterii."
	},
	map: {
		name: "Mapa archipelagu",
		icon: "🗺️",
		category: "tool",
		stack: 1,
		purpose: "Zaznacza jaskinie, ruiny i wraki na odkrytych terenach. Zobaczysz je w zakładce Tratwa."
	},
	compass: {
		name: "Kompas",
		icon: "🧭",
		category: "tool",
		stack: 1,
		purpose: "Pokazuje na ekranie strony świata i drogę do domu, dopóki masz go w plecaku. Na drogę tratwą wystarczy też mniej jedzenia."
	},
	snorkel: {
		name: "Rurka do nurkowania",
		icon: "🤿",
		category: "tool",
		stack: 1,
		purpose: "Oddychasz przez nią do 3 metrów pod wodą."
	},
	airTank: {
		name: "Butla tlenowa",
		icon: "🧯",
		category: "tool",
		stack: 3,
		purpose: "Daje 75 sekund powietrza. Otwiera się sama, gdy pod wodą skończy się wdech."
	},
	fins: {
		name: "Płetwy",
		icon: "🐸",
		category: "tool",
		stack: 1,
		purpose: "Pływasz szybciej o prawie połowę."
	},
	sack: {
		name: "Stary worek",
		icon: "🎒",
		category: "tool",
		stack: 1,
		carry: 4,
		purpose: "4 dodatkowe miejsca na rzeczy. Możesz go powiększyć kawałkiem skóry."
	},
	palmBasket: {
		name: "Kosz na plecy",
		icon: "🧺",
		category: "tool",
		stack: 1,
		carry: 6,
		purpose: "6 dodatkowych miejsc na rzeczy. Z liści palmy."
	},
	backpack: {
		name: "Plecak z plecionki",
		icon: "🎒",
		category: "tool",
		stack: 1,
		carry: 8,
		purpose: "8 dodatkowych miejsc na rzeczy."
	},
	bigSack: {
		name: "Powiększony worek",
		icon: "🎒",
		category: "tool",
		stack: 1,
		carry: 10,
		purpose: "10 dodatkowych miejsc na rzeczy. Stary worek z doszytą skórą."
	},
	hidePack: {
		name: "Plecak ze skóry",
		icon: "🎒",
		category: "tool",
		stack: 1,
		carry: 14,
		purpose: "14 dodatkowych miejsc na rzeczy, najwięcej ze wszystkich plecaków."
	},
	shovel: {
		name: "Łopata",
		icon: "🥄",
		category: "tool",
		stack: 1,
		hold: .85,
		strike: 18,
		swing: 1,
		lunge: .2,
		purpose: "Wykopiesz nią glinę.",
		wear: {
			gather: 8,
			craft: 5
		}
	},
	sledge: {
		name: "Młot kamieniarski",
		icon: "🦯",
		category: "tool",
		stack: 1,
		hold: .8,
		strike: 34,
		swing: 1.25,
		purpose: "Rozbija głazy szybciej niż kilof i daje więcej kamieni. W walce bije mocno, ale wolno.",
		wear: {
			gather: 3,
			hit: 4
		},
		gatherBonus: { quantity: {
			boulder: 4,
			obsidianRock: 1,
			oreVein: 1
		} }
	},
	pickaxe: {
		name: "Kilof",
		icon: "⛏️",
		category: "tool",
		stack: 1,
		hold: .85,
		strike: 26,
		swing: 1.1,
		purpose: "Rozbijesz nim skałki na kamienie.",
		wear: { gather: 8 }
	},
	needle: {
		name: "Igła",
		icon: "🪡",
		category: "tool",
		stack: 1,
		purpose: "Do szycia przy stole krawieckim.",
		wear: { craft: 8 }
	},
	pot: {
		name: "Naczynie gliniane",
		icon: "🏺",
		category: "tool",
		stack: 4,
		purpose: "Pijąc ze zbiornika, nabierasz do niego 2 porcje surowej wody na drogę."
	},
	coconutCup: {
		name: "Pusty kokos",
		icon: "🧉",
		category: "tool",
		stack: 6,
		purpose: "Mieści 1 porcję wody. Zostaje po zjedzonym kokosie."
	},
	bucket: {
		name: "Wiadro",
		icon: "🪣",
		category: "tool",
		stack: 2,
		purpose: "Mieści 5 porcji wody."
	},
	canister: {
		name: "Pusty kanister",
		icon: "🧴",
		category: "tool",
		stack: 4,
		purpose: "Mieści 4 porcje wody, a rafineria naleje do niego paliwo."
	},
	barkArmor: {
		name: "Pancerz z kory",
		icon: "🦺",
		category: "tool",
		stack: 1,
		guard: {
			slot: "body",
			blocks: 12,
			wear: 9
		}
	},
	hideArmor: {
		name: "Pancerz ze skóry",
		icon: "🥋",
		category: "tool",
		stack: 1,
		guard: {
			slot: "body",
			blocks: 22,
			wear: 5
		}
	},
	plateArmor: {
		name: "Pancerz z blachy",
		icon: "🛡️",
		category: "tool",
		stack: 1,
		guard: {
			slot: "body",
			blocks: 35,
			wear: 3,
			heavy: true
		}
	},
	hideJacket: {
		name: "Kurtka skórzana",
		icon: "🧥",
		category: "tool",
		stack: 1,
		guard: {
			slot: "body",
			blocks: 14,
			wear: 5,
			storm: true
		},
		purpose: "Lekka osłona. Burza cię w niej nie rani."
	},
	pocketVest: {
		name: "Kamizelka z kieszeniami",
		icon: "🦺",
		category: "tool",
		stack: 1,
		guard: {
			slot: "body",
			blocks: 10,
			wear: 6,
			pockets: 4
		},
		purpose: "4 dodatkowe miejsca na rzeczy, ale chroni słabiej niż pancerz."
	},
	kevlar: {
		name: "Kamizelka kuloodporna",
		icon: "🦺",
		category: "tool",
		stack: 1,
		guard: {
			slot: "body",
			blocks: 42,
			wear: 2
		},
		purpose: "Najlepszy pancerz i lekki w wodzie. Leży tylko w bunkrach."
	},
	cuirass: {
		name: "Kirys konkwistadora",
		icon: "🛡️",
		category: "tool",
		stack: 1,
		guard: {
			slot: "body",
			blocks: 38,
			wear: 2,
			heavy: true
		},
		purpose: "Hiszpańska stal sprzed wieków. Stoi tylko w fortach."
	},
	morion: {
		name: "Hełm konkwistadora",
		icon: "🪖",
		category: "tool",
		stack: 1,
		guard: {
			slot: "head",
			blocks: 15,
			wear: 2,
			heavy: true
		},
		purpose: "Hiszpański hełm z grzebieniem. Stoi tylko w fortach."
	},
	sandals: {
		name: "Sandały z plecionki",
		icon: "🐾",
		category: "tool",
		stack: 1,
		guard: {
			slot: "feet",
			blocks: 2,
			wear: 8,
			snakes: .75
		},
		purpose: "Ukąszenia węży i pająków są trochę słabsze."
	},
	hideBoots: {
		name: "Buty ze skóry",
		icon: "🐾",
		category: "tool",
		stack: 1,
		guard: {
			slot: "feet",
			blocks: 5,
			wear: 5,
			snakes: .4
		},
		purpose: "Węże i pająki prawie nie przegryzają ich skóry."
	},
	hideCap: {
		name: "Czapka ze skóry",
		icon: "🧢",
		category: "tool",
		stack: 1,
		guard: {
			slot: "head",
			blocks: 7,
			wear: 5
		}
	},
	helmet: {
		name: "Hełm z blachy",
		icon: "🪖",
		category: "tool",
		stack: 1,
		guard: {
			slot: "head",
			blocks: 13,
			wear: 3,
			heavy: true
		}
	},
	coat: {
		name: "Płaszcz",
		icon: "🧥",
		category: "tool",
		stack: 1,
		purpose: "Burza cię nie rani, nawet pod gołym niebem."
	},
	waterFilter: {
		name: "Filtr wody",
		icon: "🧪",
		category: "tool",
		stack: 1,
		purpose: "Woda nabierana do naczyń jest od razu czysta.",
		wear: { craft: 5 }
	},
	saw: {
		name: "Piła",
		icon: "🪚",
		category: "tool",
		stack: 1,
		hold: .95,
		strike: 11,
		purpose: "W warsztacie robi z kłody 3 deski zamiast 2.",
		wear: { craft: 3 }
	},
	pliers: {
		name: "Szczypce",
		icon: "🗜️",
		category: "tool",
		stack: 1,
		purpose: "Do obróbki złomu i metalu.",
		wear: { craft: 3 }
	},
	wrench: {
		name: "Klucz",
		icon: "🔧",
		category: "tool",
		stack: 1,
		purpose: "Odkręcisz nim blachę z wraków.",
		wear: {
			gather: 5,
			craft: 4
		}
	},
	battery: {
		name: "Bateria",
		icon: "🔋",
		category: "material",
		stack: 6,
		purpose: "Do latarki. Wymienia się sama, gdy poprzednia się wyczerpie."
	}
};
/** Lek: przywraca tylko zdrowie. Nie je się go i nie wrzuca do garnka. */
var isMedicine = (id) => {
	const { restores } = items[id];
	return restores?.health !== void 0 && !restores.hunger && !restores.thirst;
};
// src/game/data/looks.ts
var looks = {
	bearded: {
		name: "Kapitan",
		about: "Broda i lniana koszula"
	},
	sailor: {
		name: "Żeglarz",
		about: "Krótkie włosy i granatowa koszulka"
	},
	curly: {
		name: "Podróżniczka",
		about: "Blond loki i niebieska koszula"
	},
	doctor: {
		name: "Lekarka",
		about: "Czarny warkocz i czerwona koszula"
	}
};
Object.keys(looks);
var isLook = (id) => typeof id === "string" && Object.hasOwn(looks, id);
// src/game/data/recipes.ts
var buildings = {
	shelter: {
		name: "Schronienie",
		icon: "⛺"
	},
	campfire: {
		name: "Ognisko",
		icon: "🔥"
	},
	fireRing: {
		name: "Ognisko w kamieniach",
		icon: "🔥"
	},
	spit: {
		name: "Ruszt nad ogniem",
		icon: "🍢"
	},
	pier: {
		name: "Pomost",
		icon: "🚣",
		many: 24
	},
	workshop: {
		name: "Warsztat",
		icon: "🧰"
	},
	loom: {
		name: "Krosno",
		icon: "🧶"
	},
	tailor: {
		name: "Stół krawiecki",
		icon: "✂️"
	},
	kiln: {
		name: "Piec gliniany",
		icon: "♨️"
	},
	collector: {
		name: "Zbieracz deszczówki",
		icon: "☔"
	},
	kitchen: {
		name: "Kuchnia",
		icon: "🍳"
	},
	dryer: {
		name: "Suszarnia",
		icon: "🎐"
	},
	rack: {
		name: "Stojak na skóry",
		icon: "🦬",
		many: 3
	},
	tripod: {
		name: "Trójnóg z garnkiem",
		icon: "🫕"
	},
	oven: {
		name: "Kamienny piec",
		icon: "💨"
	},
	bed: {
		name: "Grządka",
		icon: "🌱",
		many: 4
	},
	well: {
		name: "Studnia",
		icon: "⛲"
	},
	composter: {
		name: "Kompostownik",
		icon: "♻️"
	},
	forge: {
		name: "Kuźnia",
		icon: "⚒️"
	},
	decorticator: {
		name: "Skrobak na korbę",
		icon: "⚙️"
	},
	electrics: {
		name: "Stół elektryka",
		icon: "🔌"
	},
	refinery: {
		name: "Rafineria",
		icon: "🏭"
	},
	solar: {
		name: "Panel z akumulatorem",
		icon: "🔆"
	},
	lamp: {
		name: "Lampa",
		icon: "💡"
	},
	pump: {
		name: "Pompa",
		icon: "🚿"
	},
	tower: {
		name: "Maszt radiowy",
		icon: "📡"
	},
	radio: {
		name: "Radiostacja",
		icon: "📻"
	},
	snare: {
		name: "Wnyki",
		icon: "➰",
		many: 3
	},
	pit: {
		name: "Wilczy dół",
		icon: "🕳️",
		many: 2
	},
	cage: {
		name: "Klatka na homary",
		icon: "🦞",
		many: 2
	},
	net: {
		name: "Sieć",
		icon: "🥅",
		many: 2
	},
	palisade: {
		name: "Palisada",
		icon: "🪵",
		many: 60
	},
	gate: {
		name: "Brama",
		icon: "🚪",
		many: 6
	},
	spikes: {
		name: "Zaostrzone pale",
		icon: "🔺",
		many: 20
	},
	watchtower: {
		name: "Wieża strażnicza",
		icon: "🗼"
	},
	bell: {
		name: "Dzwon alarmowy",
		icon: "🔔"
	}
};
var recipes = {
	stick: {
		category: "materials",
		purpose: "Patyki leżą też na ziemi.",
		work: 14,
		requirements: { branch: 1 },
		tools: ["knife"],
		count: 3,
		result: {
			kind: "item",
			id: "stick"
		}
	},
	chopSticks: {
		category: "materials",
		ease: .25,
		name: "Patyki z pnia",
		purpose: "Połóż pień obok siebie i porąb go siekierą.",
		work: 27,
		requirements: { trunk: 1 },
		tools: ["axe"],
		count: 8,
		result: {
			kind: "item",
			id: "stick"
		}
	},
	splitLog: {
		category: "materials",
		ease: .25,
		name: "Kłody z pnia",
		purpose: "Siekiera służy za klin, a młotek ją wbija. Na palisadę, wieżę i tratwę.",
		work: 22,
		requirements: { trunk: 1 },
		tools: ["axe", "hammer"],
		count: 2,
		result: {
			kind: "item",
			id: "wood"
		}
	},
	trunkPlank: {
		category: "materials",
		ease: .25,
		name: "Deski z pnia",
		purpose: "Piła daje z pnia najwięcej desek.",
		work: 31,
		requirements: { trunk: 1 },
		tools: ["saw"],
		count: 6,
		result: {
			kind: "item",
			id: "plank"
		}
	},
	fiber: {
		category: "materials",
		purpose: "Włókna daje też włóknista trawa.",
		work: 14,
		requirements: { vine: 1 },
		or: [{ bark: 1 }],
		tools: ["knife"],
		count: 3,
		result: {
			kind: "item",
			id: "fiber"
		}
	},
	twine: {
		category: "materials",
		purpose: "Wiąże narzędzia i kosze.",
		work: 18,
		requirements: { fiber: 3 },
		or: [{ agaveFiber: 3 }],
		result: {
			kind: "item",
			id: "twine"
		}
	},
	thread: {
		category: "materials",
		purpose: "Do szycia skór i ubrań.",
		work: 14,
		requirements: { agaveFiber: 1 },
		or: [{ sinew: 1 }],
		tools: ["knife"],
		count: 2,
		result: {
			kind: "item",
			id: "thread"
		}
	},
	agaveFiber: {
		category: "materials",
		purpose: "Zeskrobujesz miąższ nożem, więc włókien jest mało. Skrobak na korbę daje trzy razy więcej.",
		work: 27,
		requirements: { agave: 2 },
		tools: ["knife"],
		count: 2,
		result: {
			kind: "item",
			id: "agaveFiber"
		}
	},
	crankedFiber: {
		category: "materials",
		name: "Włókno agawy ze skrobaka",
		purpose: "Wsuwasz liście, kręcisz korbą, a bęben sam zdziera miąższ. Z jednego liścia są 3 włókna.",
		work: 27,
		requirements: { agave: 3 },
		count: 9,
		station: "decorticator",
		result: {
			kind: "item",
			id: "agaveFiber"
		}
	},
	roller: {
		category: "materials",
		purpose: "Kłoda z wbitymi ostrzami. Część skrobaka na korbę.",
		work: 45,
		requirements: {
			wood: 1,
			blade: 4
		},
		tools: ["hammer", "knife"],
		result: {
			kind: "item",
			id: "roller"
		}
	},
	crank: {
		category: "materials",
		purpose: "Część skrobaka na korbę.",
		work: 22,
		requirements: {
			stick: 3,
			twine: 1
		},
		tools: ["knife"],
		result: {
			kind: "item",
			id: "crank"
		}
	},
	scrapedHide: {
		category: "materials",
		purpose: "Oczyszczona skóra już nie gnije. Potem powieś ją na stojaku.",
		work: 27,
		requirements: { rawHide: 1 },
		or: [{ oldHide: 1 }],
		tools: ["knife"],
		result: {
			kind: "item",
			id: "scrapedHide"
		}
	},
	rope: {
		category: "materials",
		purpose: "Potrzebna do schronienia, skrzyni i tratwy.",
		work: 27,
		requirements: { twine: 3 },
		or: [{ vine: 3 }],
		result: {
			kind: "item",
			id: "rope"
		}
	},
	obsidianBlade: {
		category: "materials",
		purpose: "Na mocniejszy nóż, siekierę, strzały i maczugę.",
		work: 22,
		requirements: { obsidian: 1 },
		tools: ["hammer"],
		count: 2,
		result: {
			kind: "item",
			id: "obsidianBlade"
		}
	},
	blade: {
		category: "materials",
		purpose: "Na nóż i siekierę.",
		work: 18,
		requirements: { stone: 2 },
		result: {
			kind: "item",
			id: "blade"
		}
	},
	weave: {
		category: "materials",
		purpose: "Na kosz, plecak i żagiel.",
		work: 22,
		requirements: { leaf: 4 },
		or: [{ reed: 4 }],
		result: {
			kind: "item",
			id: "weave"
		}
	},
	plank: {
		category: "materials",
		purpose: "Na dom, tratwę i skrzynie.",
		work: 22,
		requirements: { wood: 1 },
		tools: ["axe"],
		count: 2,
		result: {
			kind: "item",
			id: "plank"
		}
	},
	canvas: {
		category: "materials",
		purpose: "Na żagiel, płaszcz i apteczkę.",
		work: 27,
		requirements: { fiber: 6 },
		or: [{ agaveFiber: 6 }],
		station: "loom",
		result: {
			kind: "item",
			id: "canvas"
		}
	},
	sailcloth: {
		category: "materials",
		purpose: "Na płócienny żagiel tratwy. Nie trzeba go już szukać w ruinach.",
		work: 50,
		requirements: {
			canvas: 3,
			twine: 2
		},
		tools: ["needle"],
		station: "tailor",
		result: {
			kind: "item",
			id: "sailcloth"
		}
	},
	sealant: {
		category: "materials",
		purpose: "Smoła z żywicy, na wzmocniony pokład.",
		work: 31,
		requirements: {
			resin: 2,
			fiber: 2
		},
		tools: ["knife"],
		station: "workshop",
		result: {
			kind: "item",
			id: "tar"
		}
	},
	brick: {
		category: "materials",
		purpose: "Na murowany dom.",
		work: 22,
		requirements: {
			clay: 2,
			stick: 1
		},
		count: 2,
		station: "kiln",
		result: {
			kind: "item",
			id: "brick"
		}
	},
	charcoal: {
		category: "materials",
		purpose: "Na filtr do wody.",
		work: 18,
		requirements: { branch: 1 },
		or: [{ stick: 2 }],
		count: 2,
		station: "campfire",
		result: {
			kind: "item",
			id: "charcoal"
		}
	},
	compost: {
		category: "materials",
		purpose: "Dodany przy sadzeniu przyspiesza wzrost o połowę.",
		work: 14,
		requirements: { leaf: 6 },
		or: [{ bark: 4 }, { fiber: 8 }],
		station: "composter",
		result: {
			kind: "item",
			id: "compost"
		}
	},
	sawnPlank: {
		category: "materials",
		name: "Deska z tartaku",
		purpose: "Piła marnuje mniej drewna niż siekiera.",
		work: 18,
		requirements: { wood: 1 },
		count: 3,
		tools: ["saw"],
		station: "workshop",
		result: {
			kind: "item",
			id: "plank"
		}
	},
	metal: {
		category: "materials",
		purpose: "Na gwoździe, blachę i narzędzia.",
		work: 27,
		requirements: { scrap: 2 },
		tools: ["hammer"],
		station: "kiln",
		result: {
			kind: "item",
			id: "metal"
		}
	},
	nails: {
		category: "materials",
		purpose: "Na wzmocnioną skrzynię i łóżko.",
		work: 18,
		requirements: { metal: 1 },
		count: 6,
		tools: ["hammer"],
		station: "workshop",
		result: {
			kind: "item",
			id: "nails"
		}
	},
	sheet: {
		category: "materials",
		purpose: "Można ją też odkręcić z wraku.",
		work: 36,
		requirements: { metal: 2 },
		tools: ["hammer", "pliers"],
		station: "forge",
		result: {
			kind: "item",
			id: "sheet"
		}
	},
	wire: {
		category: "materials",
		purpose: "Przewody są też przy wrakach.",
		work: 27,
		requirements: {
			metal: 1,
			resin: 1
		},
		count: 3,
		tools: ["pliers"],
		station: "workshop",
		result: {
			kind: "item",
			id: "wire"
		}
	},
	salt: {
		category: "materials",
		purpose: "Odparowana woda morska. Tylko na heksie z brzegiem.",
		work: 24,
		requirements: { stick: 2 },
		count: 3,
		tools: ["pot"],
		station: "fireRing",
		sea: true,
		result: {
			kind: "item",
			id: "salt"
		}
	},
	jar: {
		category: "materials",
		purpose: "Na przetwory, które się nie psują.",
		work: 30,
		requirements: {
			clay: 2,
			stick: 1
		},
		count: 3,
		station: "kiln",
		result: {
			kind: "item",
			id: "jar"
		}
	},
	cable: {
		category: "materials",
		purpose: "Łączy antenę na maszcie z radiostacją.",
		work: 36,
		requirements: {
			wire: 3,
			tar: 1
		},
		or: [{
			wire: 3,
			resin: 2
		}],
		tools: ["pliers"],
		station: "workshop",
		result: {
			kind: "item",
			id: "cable"
		}
	},
	fuel: {
		category: "materials",
		purpose: "Ropa sączy się z ziemi na bagnach, na sawannie Wyspy Fortów i w górach.",
		work: 54,
		requirements: {
			crude: 3,
			charcoal: 1,
			canister: 2
		},
		count: 2,
		station: "refinery",
		result: {
			kind: "item",
			id: "fuel"
		}
	},
	engine: {
		category: "materials",
		purpose: "Naprawiony silnik z wraku. Do tratwy, na rufę.",
		work: 63,
		requirements: {
			brokenEngine: 1,
			metal: 3,
			sheet: 1,
			tar: 1
		},
		tools: ["wrench", "pliers"],
		station: "forge",
		result: {
			kind: "item",
			id: "engine"
		}
	},
	map: {
		category: "tools",
		purpose: "Zaznacza jaskinie, ruiny i wraki na odkrytych terenach.",
		work: 22,
		requirements: {
			canvas: 1,
			charcoal: 1
		},
		result: {
			kind: "item",
			id: "map"
		}
	},
	knife: {
		category: "tools",
		purpose: "Pierwsze narzędzie. Więcej liści, włókien i lian.",
		work: 31,
		requirements: {
			blade: 1,
			stick: 1,
			twine: 1
		},
		result: {
			kind: "item",
			id: "knife"
		}
	},
	obsidianKnife: {
		category: "tools",
		name: "Obsydianowy nóż",
		purpose: "Starcza na dwa razy dłużej i bije mocniej niż kamienny.",
		work: 36,
		requirements: {
			obsidianBlade: 1,
			stick: 1,
			resin: 1
		},
		wear: -100,
		result: {
			kind: "item",
			id: "knife"
		}
	},
	obsidianAxe: {
		category: "tools",
		name: "Obsydianowa siekiera",
		purpose: "Starcza na dwa razy dłużej i bije mocniej niż kamienna.",
		work: 45,
		requirements: {
			obsidianBlade: 2,
			stick: 2,
			rope: 1
		},
		tools: ["knife"],
		wear: -100,
		result: {
			kind: "item",
			id: "axe"
		}
	},
	obsidianClub: {
		category: "tools",
		purpose: "Najmocniejsza broń do ręki.",
		work: 54,
		requirements: {
			plank: 1,
			obsidianBlade: 4,
			resin: 1,
			rope: 1
		},
		tools: ["knife"],
		result: {
			kind: "item",
			id: "obsidianClub"
		}
	},
	obsidianArrow: {
		category: "tools",
		purpose: "Ranią mocniej niż zwykłe strzały i wytrzymują więcej strzałów.",
		work: 27,
		requirements: {
			stick: 2,
			obsidianBlade: 1,
			leaf: 1
		},
		tools: ["knife"],
		count: 4,
		result: {
			kind: "item",
			id: "obsidianArrow"
		}
	},
	axe: {
		category: "tools",
		purpose: "Bez niej nie zetniesz drzewa i nie zrobisz desek.",
		work: 40,
		requirements: {
			blade: 1,
			stick: 2,
			rope: 1
		},
		tools: ["knife"],
		result: {
			kind: "item",
			id: "axe"
		}
	},
	hammer: {
		category: "tools",
		purpose: "Potrzebny do budowania domu, tratwy, schronienia i skrzyń.",
		work: 36,
		requirements: {
			stone: 2,
			stick: 1,
			rope: 1
		},
		tools: ["knife"],
		result: {
			kind: "item",
			id: "hammer"
		}
	},
	castNet: {
		category: "tools",
		purpose: "Zarzucasz ją z brzegu, stojąc w wodzie, z pomostu albo z tratwy. Łapie dwie albo trzy ryby naraz.",
		work: 50,
		requirements: {
			twine: 6,
			stone: 3
		},
		tools: ["knife"],
		result: {
			kind: "item",
			id: "castNet"
		}
	},
	fishingRod: {
		category: "tools",
		purpose: "Ryby biorą częściej.",
		work: 40,
		requirements: {
			stick: 2,
			twine: 2,
			shell: 1
		},
		or: [{
			bamboo: 2,
			twine: 2,
			shell: 1
		}],
		tools: ["knife"],
		result: {
			kind: "item",
			id: "fishingRod"
		}
	},
	shellBlade: {
		category: "tools",
		purpose: "Rozbij muszlę kamieniem. Ostrze zastępuje nóż przy jednej robocie.",
		work: 9,
		requirements: { shell: 1 },
		tools: ["stone"],
		result: {
			kind: "item",
			id: "shellBlade"
		}
	},
	carveStick: {
		category: "materials",
		name: "Struganie patyka",
		purpose: "Zaostrzony patyk i 3 porcje wiórów na podpałkę.",
		work: 12,
		requirements: { stick: 1 },
		tools: ["knife"],
		also: { shavings: 3 },
		result: {
			kind: "item",
			id: "sharpStick"
		}
	},
	fireSteel: {
		category: "tools",
		purpose: "Z hubką albo wiórami zapala ognisko i pochodnie, nawet w burzy.",
		work: 18,
		requirements: {
			scrap: 1,
			stone: 1
		},
		result: {
			kind: "item",
			id: "fireSteel"
		}
	},
	tinder: {
		category: "tools",
		purpose: "Do krzesiwa. Jedna hubka to jedno zapalenie.",
		work: 14,
		requirements: {
			bark: 1,
			fiber: 1
		},
		count: 3,
		result: {
			kind: "item",
			id: "tinder"
		}
	},
	torch: {
		category: "tools",
		purpose: "Światło na 2,5 godziny w jaskiniach, ruinach i nocą. Weź kilka.",
		work: 10,
		requirements: {
			stick: 1,
			leaf: 1
		},
		or: [{
			stick: 1,
			fiber: 1
		}],
		result: {
			kind: "item",
			id: "torch"
		}
	},
	resinTorch: {
		category: "tools",
		purpose: "Jedna porcja żywicy starcza na trzy pochodnie.",
		work: 18,
		requirements: {
			stick: 3,
			fiber: 2,
			resin: 1
		},
		count: 3,
		result: {
			kind: "item",
			id: "torch"
		}
	},
	pickaxe: {
		category: "tools",
		purpose: "Rozbija skałki. Z jednej jest 5-7 kamieni.",
		work: 54,
		requirements: {
			blade: 2,
			stick: 2,
			rope: 2
		},
		tools: ["knife", "hammer"],
		result: {
			kind: "item",
			id: "pickaxe"
		}
	},
	sledge: {
		category: "tools",
		purpose: "Rozbija głazy na jeszcze więcej kamieni niż kilof.",
		work: 54,
		requirements: {
			metal: 3,
			stick: 2
		},
		tools: ["hammer", "pliers"],
		station: "forge",
		result: {
			kind: "item",
			id: "sledge"
		}
	},
	shovel: {
		category: "tools",
		purpose: "Kopie glinę na piec, cegły i naczynia.",
		work: 40,
		requirements: {
			plank: 2,
			stick: 1,
			rope: 1
		},
		tools: ["knife", "axe"],
		station: "workshop",
		result: {
			kind: "item",
			id: "shovel"
		}
	},
	compass: {
		category: "tools",
		purpose: "Namagnesowana igła kręci się w drewnianym pudełku i zawsze pokazuje północ. Gotowe kompasy leżą przy wrakach.",
		work: 30,
		requirements: {
			metal: 1,
			needle: 1,
			plank: 1
		},
		tools: ["pliers"],
		station: "forge",
		result: {
			kind: "item",
			id: "compass"
		}
	},
	needle: {
		category: "tools",
		purpose: "Z kolca na końcu liścia agawy, z kości albo z ości ryby. Do szycia skór, żagla i płaszcza.",
		work: 14,
		requirements: { agave: 1 },
		or: [{ bone: 1 }, { fish: 1 }],
		tools: ["knife"],
		result: {
			kind: "item",
			id: "needle"
		}
	},
	pot: {
		category: "tools",
		purpose: "Do gotowania i na 2 porcje wody.",
		work: 36,
		requirements: {
			clay: 3,
			stick: 1
		},
		station: "kiln",
		result: {
			kind: "item",
			id: "pot"
		}
	},
	bucket: {
		category: "tools",
		purpose: "Mieści 5 porcji wody.",
		work: 36,
		requirements: {
			plank: 3,
			rope: 1
		},
		tools: ["knife", "hammer"],
		station: "workshop",
		result: {
			kind: "item",
			id: "bucket"
		}
	},
	canister: {
		category: "tools",
		purpose: "Mieści 4 porcje wody, a rafineria naleje do niego paliwo.",
		work: 40,
		requirements: { sheet: 1 },
		count: 2,
		tools: ["hammer", "pliers"],
		station: "forge",
		result: {
			kind: "item",
			id: "canister"
		}
	},
	coat: {
		category: "tools",
		purpose: "Chroni przed burzą, gdy nie masz dachu.",
		work: 63,
		requirements: {
			weave: 3,
			canvas: 2,
			thread: 2
		},
		tools: ["needle"],
		station: "tailor",
		result: {
			kind: "item",
			id: "coat"
		}
	},
	barkArmor: {
		category: "tools",
		purpose: "Prosty pancerz na początek. Noś go na sobie, a rany będą lżejsze.",
		work: 40,
		requirements: {
			bark: 6,
			rope: 2
		},
		tools: ["knife"],
		result: {
			kind: "item",
			id: "barkArmor"
		}
	},
	sandals: {
		category: "tools",
		purpose: "Trochę chronią przed ukąszeniami.",
		work: 27,
		requirements: {
			weave: 1,
			twine: 2
		},
		tools: ["knife"],
		result: {
			kind: "item",
			id: "sandals"
		}
	},
	hideBoots: {
		category: "tools",
		purpose: "Wąż i pająk prawie nic ci w nich nie zrobią.",
		work: 45,
		requirements: {
			hide: 2,
			thread: 2
		},
		tools: ["needle", "knife"],
		result: {
			kind: "item",
			id: "hideBoots"
		}
	},
	hideJacket: {
		category: "tools",
		purpose: "Lekka osłona, w której burza cię nie rani.",
		work: 54,
		requirements: {
			hide: 3,
			thread: 2
		},
		tools: ["needle", "knife"],
		station: "tailor",
		result: {
			kind: "item",
			id: "hideJacket"
		}
	},
	pocketVest: {
		category: "tools",
		purpose: "4 dodatkowe miejsca na rzeczy, ale słabsza osłona.",
		work: 54,
		requirements: {
			hide: 2,
			thread: 3,
			canvas: 1
		},
		tools: ["needle", "knife"],
		station: "tailor",
		result: {
			kind: "item",
			id: "pocketVest"
		}
	},
	hideCap: {
		category: "tools",
		purpose: "Osłania głowę.",
		work: 27,
		requirements: {
			hide: 1,
			thread: 1
		},
		tools: ["needle"],
		result: {
			kind: "item",
			id: "hideCap"
		}
	},
	hideArmor: {
		category: "tools",
		purpose: "Lekki i mocniejszy niż kora. Nie przeszkadza w pływaniu.",
		work: 63,
		requirements: {
			hide: 3,
			thread: 3
		},
		tools: ["needle", "knife"],
		station: "tailor",
		result: {
			kind: "item",
			id: "hideArmor"
		}
	},
	helmet: {
		category: "tools",
		purpose: "Najlepsza osłona głowy, ale pływa się w nim ciężko.",
		work: 54,
		requirements: {
			sheet: 1,
			hide: 1
		},
		tools: ["hammer", "pliers"],
		station: "forge",
		result: {
			kind: "item",
			id: "helmet"
		}
	},
	plateArmor: {
		category: "tools",
		purpose: "Zatrzymuje najwięcej. W wodzie jest ciężki, więc zdejmij go przed pływaniem.",
		work: 72,
		requirements: {
			sheet: 3,
			hide: 1,
			rope: 2
		},
		tools: ["hammer", "pliers"],
		station: "forge",
		result: {
			kind: "item",
			id: "plateArmor"
		}
	},
	bandage: {
		category: "medicine",
		purpose: "Zatrzymuje krwawienie po głębokiej ranie i leczy 8 punktów.",
		work: 18,
		requirements: { agaveFiber: 3 },
		or: [{ canvas: 1 }],
		tools: ["knife"],
		count: 2,
		result: {
			kind: "item",
			id: "bandage"
		}
	},
	poultice: {
		category: "medicine",
		purpose: "Zatrzymuje krwawienie i leczy 16 punktów. Aloes rośnie na plażach i zboczach.",
		work: 22,
		requirements: {
			aloe: 2,
			leaf: 1
		},
		tools: ["knife"],
		result: {
			kind: "item",
			id: "poultice"
		}
	},
	salve: {
		category: "medicine",
		purpose: "Aloes z żywicą. Zatrzymuje krwawienie i leczy 28 punktów.",
		work: 36,
		requirements: {
			aloe: 4,
			resin: 1
		},
		tools: ["pot"],
		station: "fireRing",
		count: 2,
		result: {
			kind: "item",
			id: "salve"
		}
	},
	antidote: {
		category: "medicine",
		purpose: "Zatrzymuje jad węży i pająków. Guako rośnie w dżungli.",
		work: 27,
		requirements: {
			guaco: 2,
			water: 1
		},
		station: "campfire",
		result: {
			kind: "item",
			id: "antidote"
		}
	},
	medkit: {
		category: "medicine",
		purpose: "Leczy 40 punktów zdrowia, zatrzymuje krwawienie i jad.",
		work: 36,
		requirements: {
			canvas: 2,
			resin: 1
		},
		tools: ["knife"],
		station: "workshop",
		result: {
			kind: "item",
			id: "medkit"
		}
	},
	waterFilter: {
		category: "tools",
		purpose: "Czysta woda prosto ze zbiornika, bez gotowania.",
		work: 36,
		requirements: {
			canvas: 2,
			charcoal: 2,
			bamboo: 1
		},
		tools: ["knife"],
		station: "workshop",
		result: {
			kind: "item",
			id: "waterFilter"
		}
	},
	girderSteel: {
		category: "tools",
		name: "Metal z segmentu masztu",
		purpose: "Tnie segment leżący obok kuźni na metal do bazy. Na maszt potrzeba trzech segmentów, a nowych nie przybędzie.",
		work: 60,
		requirements: { charcoal: 2 },
		tools: ["saw", "hammer"],
		station: "forge",
		girders: 1,
		count: 8,
		result: {
			kind: "item",
			id: "metal"
		}
	},
	metalAxe: {
		category: "tools",
		name: "Metalowa siekiera",
		purpose: "Starcza na trzy razy dłużej niż kamienna.",
		work: 54,
		requirements: {
			metal: 2,
			stick: 1
		},
		tools: ["hammer", "pliers"],
		station: "forge",
		wear: -200,
		result: {
			kind: "item",
			id: "axe"
		}
	},
	metalPickaxe: {
		category: "tools",
		name: "Metalowy kilof",
		purpose: "Starcza na trzy razy dłużej niż kamienny.",
		work: 54,
		requirements: {
			metal: 2,
			stick: 2
		},
		tools: ["hammer", "pliers"],
		station: "forge",
		wear: -200,
		result: {
			kind: "item",
			id: "pickaxe"
		}
	},
	metalShovel: {
		category: "tools",
		name: "Metalowa łopata",
		purpose: "Starcza na trzy razy dłużej niż drewniana.",
		work: 54,
		requirements: {
			sheet: 1,
			stick: 1
		},
		tools: ["hammer", "pliers"],
		station: "forge",
		wear: -200,
		result: {
			kind: "item",
			id: "shovel"
		}
	},
	metalSpear: {
		category: "tools",
		name: "Metalowa włócznia",
		purpose: "Starcza na trzy razy dłużej niż zwykła.",
		work: 54,
		requirements: {
			metal: 1,
			stick: 2,
			rope: 1
		},
		tools: ["hammer", "pliers"],
		station: "forge",
		wear: -200,
		result: {
			kind: "item",
			id: "spear"
		}
	},
	saw: {
		category: "tools",
		purpose: "Z kłody robi 3 deski zamiast 2.",
		work: 54,
		requirements: {
			metal: 1,
			plank: 1
		},
		tools: ["hammer", "pliers"],
		station: "forge",
		result: {
			kind: "item",
			id: "saw"
		}
	},
	pliers: {
		category: "tools",
		purpose: "Do obróbki złomu i metalu.",
		work: 54,
		requirements: { metal: 2 },
		tools: ["hammer"],
		station: "forge",
		result: {
			kind: "item",
			id: "pliers"
		}
	},
	wrench: {
		category: "tools",
		purpose: "Odkręca blachę z wraków.",
		work: 54,
		requirements: { metal: 2 },
		tools: ["hammer"],
		station: "forge",
		result: {
			kind: "item",
			id: "wrench"
		}
	},
	stickSpear: {
		category: "tools",
		purpose: "Zaostrz nożem gruby kij, a drugim go wzmocnij. Wystarczy też ostrze z muszli.",
		work: 14,
		requirements: { branch: 2 },
		or: [{
			stick: 2,
			twine: 1
		}],
		tools: ["knife"],
		result: {
			kind: "item",
			id: "stickSpear"
		}
	},
	bambooSpear: {
		category: "tools",
		purpose: "Ścięty na ukos bambus. Dłuższa niż kij i mocniejsza.",
		work: 16,
		requirements: { bamboo: 2 },
		tools: ["knife"],
		result: {
			kind: "item",
			id: "bambooSpear"
		}
	},
	spear: {
		category: "tools",
		purpose: "Nocne zwierzęta ranią o połowę słabiej. Obsydian leży po erupcjach i w świątyniach.",
		work: 36,
		requirements: {
			stick: 2,
			twine: 1,
			obsidian: 1
		},
		tools: ["knife"],
		result: {
			kind: "item",
			id: "spear"
		}
	},
	bow: {
		category: "tools",
		purpose: "Trafia z daleka, zanim zwierzę do ciebie dobiegnie.",
		work: 45,
		requirements: {
			stick: 3,
			twine: 2
		},
		or: [{
			bamboo: 2,
			twine: 2
		}],
		tools: ["knife"],
		result: {
			kind: "item",
			id: "bow"
		}
	},
	arrow: {
		category: "tools",
		purpose: "Strzały do łuku.",
		work: 22,
		requirements: {
			stick: 2,
			stone: 1,
			leaf: 1
		},
		tools: ["knife"],
		count: 4,
		result: {
			kind: "item",
			id: "arrow"
		}
	},
	crossbow: {
		category: "tools",
		purpose: "Najmocniejsza broń. Po każdym strzale trzeba ją długo ładować.",
		work: 72,
		requirements: {
			hardwood: 2,
			metal: 2,
			rope: 1,
			twine: 2
		},
		tools: ["knife", "hammer"],
		station: "workshop",
		result: {
			kind: "item",
			id: "crossbow"
		}
	},
	bolt: {
		category: "tools",
		purpose: "Bełty do kuszy.",
		work: 27,
		requirements: {
			metal: 1,
			stick: 2
		},
		tools: ["hammer", "pliers"],
		station: "forge",
		count: 6,
		result: {
			kind: "item",
			id: "bolt"
		}
	},
	speargun: {
		category: "tools",
		purpose: "Najlepsza obrona przed rekinami, wpław i pod wodą.",
		work: 60,
		requirements: {
			hardwood: 1,
			metal: 2,
			rope: 2,
			resin: 1
		},
		tools: ["knife", "hammer"],
		station: "workshop",
		result: {
			kind: "item",
			id: "speargun"
		}
	},
	harpoon: {
		category: "tools",
		purpose: "Broni przed rekinami i mureną, także pod wodą.",
		work: 45,
		requirements: {
			stick: 3,
			rope: 2,
			obsidian: 1
		},
		or: [{
			stick: 3,
			rope: 2,
			metal: 1
		}],
		tools: ["knife"],
		result: {
			kind: "item",
			id: "harpoon"
		}
	},
	snorkel: {
		category: "tools",
		purpose: "Pod wodą oddychasz przez nią do 3 metrów głębokości. Dobra na początek nurkowania.",
		work: 30,
		requirements: {
			stick: 1,
			shell: 2,
			tar: 1
		},
		or: [{
			bamboo: 1,
			shell: 2,
			resin: 1
		}],
		tools: ["knife"],
		result: {
			kind: "item",
			id: "snorkel"
		}
	},
	shelter: {
		category: "building",
		purpose: "Lepszy sen i ochrona przed burzą. Zwierzęta atakują rzadziej i słabiej.",
		work: 58,
		requirements: {
			stick: 6,
			leaf: 8,
			rope: 2
		},
		or: [{
			bamboo: 5,
			leaf: 8,
			rope: 2
		}],
		tools: ["knife", "hammer"],
		result: {
			kind: "building",
			id: "shelter"
		}
	},
	campfire: {
		category: "building",
		purpose: "Ułóż patyki, a potem rozpal je podpałką. Upieczesz nad nim rybę i warzywa. Trzeba dokładać drewna, bo zgaśnie. Odstrasza nocne zwierzęta, a razem ze schronieniem daje pełne bezpieczeństwo.",
		work: 18,
		requirements: { stick: 5 },
		fire: true,
		result: {
			kind: "building",
			id: "campfire"
		}
	},
	fireRing: {
		category: "building",
		purpose: "Obkładasz ognisko kamieniami. Drewno starcza prawie dwa razy dłużej, a na kamieniach można postawić garnek: gotować wodę, sól, maść i homara.",
		work: 18,
		requirements: { stone: 6 },
		upgrades: "campfire",
		result: {
			kind: "building",
			id: "fireRing"
		}
	},
	spit: {
		category: "building",
		purpose: "Dwa stojaki i kij nad ogniskiem w kamieniach. Upieczesz na nim mięso i szaszłyki.",
		work: 22,
		requirements: {
			stick: 3,
			twine: 1
		},
		upgrades: "fireRing",
		result: {
			kind: "building",
			id: "spit"
		}
	},
	pier: {
		category: "building",
		purpose: "Odcinek pomostu od plaży w głąb morza, 3 metry. Następne dostawiasz z jego końca. Przy pomoście cumuje się tratwę i nie trzeba jej spychać z piasku.",
		work: 45,
		requirements: {
			wood: 2,
			plank: 2,
			rope: 1
		},
		or: [{
			bamboo: 5,
			plank: 2,
			rope: 1
		}],
		tools: ["axe", "hammer"],
		result: {
			kind: "building",
			id: "pier"
		}
	},
	workshop: {
		category: "stations",
		purpose: "Tu powstaje łopata, apteczka i smoła z żywicy.",
		work: 63,
		requirements: {
			plank: 8,
			stick: 4,
			rope: 2
		},
		tools: ["axe", "hammer"],
		result: {
			kind: "building",
			id: "workshop"
		}
	},
	loom: {
		category: "stations",
		purpose: "Tka płótno z włókien.",
		work: 63,
		requirements: {
			bamboo: 6,
			plank: 4,
			rope: 2
		},
		tools: ["knife", "hammer"],
		result: {
			kind: "building",
			id: "loom"
		}
	},
	tailor: {
		category: "stations",
		purpose: "Tu uszyjesz żagiel i płaszcz.",
		work: 63,
		requirements: {
			plank: 6,
			stick: 2,
			rope: 2
		},
		tools: ["knife", "hammer"],
		result: {
			kind: "building",
			id: "tailor"
		}
	},
	kiln: {
		category: "stations",
		purpose: "Wypala cegły i naczynia.",
		work: 63,
		requirements: {
			clay: 12,
			stone: 8
		},
		tools: ["shovel", "hammer"],
		result: {
			kind: "building",
			id: "kiln"
		}
	},
	collector: {
		category: "stations",
		purpose: "Zbiera wodę pitną: dużo w deszczowy dzień, po trochu z rosy.",
		work: 45,
		requirements: {
			bamboo: 4,
			leaf: 6,
			rope: 2
		},
		tools: ["knife", "hammer"],
		result: {
			kind: "building",
			id: "collector"
		}
	},
	kitchen: {
		category: "stations",
		purpose: "Zastępuje ognisko i trójnóg, a do tego robi sałatki, dżem i dania w słoikach.",
		work: 63,
		requirements: {
			stone: 8,
			clay: 4,
			plank: 4,
			pot: 1
		},
		tools: ["hammer"],
		fire: true,
		result: {
			kind: "building",
			id: "kitchen"
		}
	},
	rack: {
		category: "stations",
		purpose: "Suszy naraz 4 oczyszczone skóry. Schną dwa dni, a w deszcz dłużej.",
		work: 27,
		requirements: {
			stick: 6,
			twine: 3
		},
		tools: ["knife"],
		result: {
			kind: "building",
			id: "rack"
		}
	},
	dryer: {
		category: "stations",
		purpose: "Suszy owoce na zapas.",
		work: 45,
		requirements: {
			stick: 6,
			rope: 4,
			weave: 2
		},
		tools: ["knife", "hammer"],
		result: {
			kind: "building",
			id: "dryer"
		}
	},
	tripod: {
		category: "stations",
		purpose: "Zupy, gulasze i kompot. Ma własny ogień, więc zastępuje ognisko, i własny garnek.",
		work: 45,
		requirements: {
			stick: 5,
			stone: 6,
			rope: 1,
			pot: 1
		},
		or: [{
			bamboo: 3,
			stone: 6,
			rope: 1,
			pot: 1
		}],
		tools: ["knife"],
		fire: true,
		result: {
			kind: "building",
			id: "tripod"
		}
	},
	oven: {
		category: "stations",
		purpose: "Piecze i wędzi na zapas. Nie trzeba przy nim pilnować ognia.",
		work: 63,
		requirements: {
			stone: 16,
			clay: 3,
			stick: 4
		},
		tools: ["hammer"],
		result: {
			kind: "building",
			id: "oven"
		}
	},
	bed: {
		category: "stations",
		purpose: "Posadzisz w niej bataty, kukurydzę albo ananasy. W obozie mieszczą się 4 grządki.",
		work: 45,
		requirements: {
			plank: 4,
			leaf: 4
		},
		tools: ["shovel", "hammer"],
		result: {
			kind: "building",
			id: "bed"
		}
	},
	composter: {
		category: "stations",
		purpose: "Zamienia liście, korę i trawę w kompost.",
		work: 45,
		requirements: {
			plank: 6,
			rope: 2
		},
		tools: ["axe", "hammer"],
		result: {
			kind: "building",
			id: "composter"
		}
	},
	well: {
		category: "stations",
		purpose: "Woda do picia i podlewania. Kop z dala od morza, bo blisko brzegu jest słona.",
		work: 90,
		requirements: {
			stone: 16,
			clay: 6,
			plank: 6,
			rope: 2
		},
		tools: ["shovel", "pickaxe"],
		result: {
			kind: "building",
			id: "well"
		}
	},
	forge: {
		category: "stations",
		purpose: "Tu powstają metalowe narzędzia i blacha.",
		work: 90,
		requirements: {
			brick: 12,
			stone: 8,
			metal: 2
		},
		tools: ["hammer"],
		result: {
			kind: "building",
			id: "forge"
		}
	},
	decorticator: {
		category: "stations",
		purpose: "Z liści agawy robi dużo włókna na nić, sznurek i płótno. Kręci się nim ręcznie, bez prądu.",
		work: 63,
		requirements: {
			plank: 4,
			roller: 1,
			crank: 1,
			stone: 2
		},
		tools: ["hammer"],
		result: {
			kind: "building",
			id: "decorticator"
		}
	},
	electrics: {
		category: "stations",
		purpose: "Uczy, jak budować panel, lampy, pompy i radiostację.",
		work: 63,
		requirements: {
			plank: 6,
			metal: 2,
			nails: 6
		},
		tools: ["hammer", "pliers"],
		result: {
			kind: "building",
			id: "electrics"
		}
	},
	refinery: {
		category: "stations",
		purpose: "Z ropy robi paliwo do silnika i generatora.",
		work: 90,
		requirements: {
			brick: 8,
			sheet: 2,
			metal: 2,
			tar: 1
		},
		tools: ["hammer", "wrench"],
		result: {
			kind: "building",
			id: "refinery"
		}
	},
	solar: {
		category: "stations",
		purpose: "W dzień ładuje akumulator. Zasila wszystko w promieniu 25 m, a latarka ładuje się obok niego sama.",
		work: 90,
		requirements: {
			brokenPanel: 1,
			battery: 2,
			electronics: 1,
			wire: 3,
			sheet: 1
		},
		tools: ["pliers", "wrench"],
		result: {
			kind: "building",
			id: "solar"
		}
	},
	lamp: {
		category: "stations",
		purpose: "Świeci w nocy, a w jej świetle nie zaatakuje cię żadne zwierzę. Potrzebuje prądu z panelu.",
		work: 45,
		requirements: {
			electronics: 1,
			wire: 2,
			metal: 1,
			wood: 1
		},
		tools: ["pliers", "hammer"],
		result: {
			kind: "building",
			id: "lamp"
		}
	},
	pump: {
		category: "stations",
		purpose: "Co rano podlewa grządki wodą ze studni. Potrzebuje prądu z panelu.",
		work: 63,
		requirements: {
			electronics: 1,
			wire: 2,
			metal: 3
		},
		tools: ["pliers", "wrench"],
		result: {
			kind: "building",
			id: "pump"
		}
	},
	tower: {
		category: "stations",
		purpose: "Antena dla radiostacji. Trzy stalowe segmenty muszą leżeć obok. Przyholuj je tratwą z innych wysp.",
		work: 150,
		requirements: {
			cable: 3,
			metal: 4,
			nails: 12,
			rope: 4,
			plank: 4,
			electronics: 1
		},
		girders: 3,
		tools: ["wrench", "pliers"],
		result: {
			kind: "building",
			id: "tower"
		}
	},
	radio: {
		category: "stations",
		purpose: "Wezwiesz przez nią ratunek, a na co dzień usłyszysz pogodę na jutro i poznasz mapę. Do 25 m obok muszą stać maszt i panel z akumulatorem.",
		work: 90,
		requirements: {
			brokenRadio: 1,
			electronics: 2,
			wire: 3,
			sheet: 1,
			plank: 4
		},
		tools: ["pliers", "wrench"],
		result: {
			kind: "building",
			id: "radio"
		}
	},
	strongChest: {
		category: "storage",
		purpose: "28 miejsc na rzeczy, prawie dwa razy więcej niż w zwykłej skrzyni.",
		work: 63,
		requirements: {
			plank: 8,
			sheet: 2,
			nails: 8
		},
		tools: ["saw", "hammer"],
		result: {
			kind: "store",
			id: "strongChest"
		}
	},
	cot: {
		category: "storage",
		purpose: "Dla pracownika: bez własnego łóżka pod dachem nikt z tobą nie zamieszka. Postaw je w domu albo obok schronienia.",
		work: 45,
		requirements: {
			stick: 6,
			weave: 2,
			twine: 2
		},
		tools: ["knife"],
		result: {
			kind: "store",
			id: "cot"
		}
	},
	bunk: {
		category: "storage",
		purpose: "Sen obok łóżka przywraca siły o ćwierć szybciej, ale tylko pod dachem.",
		work: 63,
		requirements: {
			plank: 4,
			weave: 4,
			nails: 4
		},
		tools: ["saw", "hammer"],
		result: {
			kind: "store",
			id: "bunk"
		}
	},
	palmBasket: {
		category: "storage",
		purpose: "6 dodatkowych miejsc na rzeczy, które nosisz. Upleciesz go bez narzędzi.",
		work: 45,
		requirements: {
			leaf: 6,
			twine: 2
		},
		result: {
			kind: "item",
			id: "palmBasket"
		}
	},
	bigSack: {
		category: "storage",
		purpose: "Doszyj skórę do starego worka, a zmieści 10 rzeczy zamiast 4.",
		work: 45,
		requirements: {
			sack: 1,
			hide: 1,
			thread: 2
		},
		tools: ["knife", "needle"],
		result: {
			kind: "item",
			id: "bigSack"
		}
	},
	hidePack: {
		category: "storage",
		purpose: "14 dodatkowych miejsc na rzeczy, które nosisz. Największy plecak.",
		work: 81,
		requirements: {
			hide: 4,
			thread: 4,
			rope: 1
		},
		tools: ["knife", "needle"],
		result: {
			kind: "item",
			id: "hidePack"
		}
	},
	backpack: {
		category: "storage",
		purpose: "8 dodatkowych miejsc na rzeczy, które nosisz.",
		work: 63,
		requirements: {
			weave: 4,
			rope: 2
		},
		tools: ["knife"],
		result: {
			kind: "item",
			id: "backpack"
		}
	},
	basket: {
		category: "storage",
		purpose: "6 miejsc na rzeczy. Tani, wystarczą liście i sznurek.",
		work: 63,
		requirements: {
			weave: 4,
			twine: 2
		},
		tools: ["knife"],
		result: {
			kind: "store",
			id: "basket"
		}
	},
	cellar: {
		category: "storage",
		purpose: "12 miejsc w chłodnym dole. Świeże jedzenie psuje się tu cztery razy wolniej. Nie da się jej przesunąć.",
		work: 81,
		requirements: {
			stone: 12,
			clay: 4,
			plank: 4
		},
		tools: ["shovel", "hammer"],
		result: {
			kind: "store",
			id: "cellar"
		}
	},
	granary: {
		category: "storage",
		purpose: "Serce wspólnej bazy: 24 miejsca na jedzenie, z których jedzą też pracownicy. Świeże jedzenie psuje się tu dwa razy wolniej. Może stać tylko jeden.",
		work: 90,
		requirements: {
			plank: 10,
			stick: 6,
			rope: 3,
			leaf: 8
		},
		tools: ["axe", "hammer"],
		result: {
			kind: "store",
			id: "granary"
		}
	},
	woodshed: {
		category: "storage",
		purpose: "24 miejsca na drewno i materiały. Stąd biorą je i tu odkładają pracownicy.",
		work: 72,
		requirements: {
			plank: 6,
			stick: 6,
			rope: 2,
			leaf: 6
		},
		tools: ["axe", "hammer"],
		result: {
			kind: "store",
			id: "woodshed"
		}
	},
	chest: {
		category: "storage",
		purpose: "16 miejsc na rzeczy. Stanie na ziemi albo na podłodze domu.",
		work: 58,
		requirements: {
			plank: 4,
			rope: 2
		},
		tools: ["axe", "hammer"],
		result: {
			kind: "store",
			id: "chest"
		}
	},
	woodBarrel: {
		category: "storage",
		purpose: "Zapas 20 porcji wody. Gotowanie i podlewanie obok bierze ją stąd.",
		work: 58,
		requirements: {
			plank: 6,
			rope: 2,
			resin: 1
		},
		or: [{
			plank: 6,
			rope: 2,
			tar: 1
		}],
		tools: ["axe", "hammer"],
		result: {
			kind: "store",
			id: "woodBarrel"
		}
	},
	metalBarrel: {
		category: "storage",
		purpose: "Mieści 40 porcji wody albo 12 kanistrów paliwa, albo 24 porcje ropy.",
		work: 63,
		requirements: {
			sheet: 3,
			nails: 4
		},
		tools: ["hammer", "wrench"],
		result: {
			kind: "store",
			id: "metalBarrel"
		}
	},
	snare: {
		category: "traps",
		purpose: "Pętla na małe zwierzęta. Przynętą są owoce.",
		work: 20,
		requirements: {
			twine: 2,
			stick: 3
		},
		tools: ["knife"],
		result: {
			kind: "building",
			id: "snare"
		}
	},
	pit: {
		category: "traps",
		purpose: "Przykryty dół na dziki i inną grubą zwierzynę. Przynętą jest mięso, ryba albo owoce.",
		work: 72,
		requirements: {
			stick: 8,
			leaf: 8
		},
		tools: ["shovel"],
		result: {
			kind: "building",
			id: "pit"
		}
	},
	cage: {
		category: "traps",
		purpose: "Stoi w płytkiej wodzie i łapie homary. Przynętą jest ryba albo mięso.",
		work: 45,
		requirements: {
			bamboo: 4,
			twine: 3
		},
		tools: ["knife"],
		result: {
			kind: "building",
			id: "cage"
		}
	},
	net: {
		category: "traps",
		purpose: "Rozpięta w płytkiej wodzie łapie ryby bez przynęty, ale sztormy ją rwą.",
		work: 45,
		requirements: {
			twine: 6,
			stick: 3
		},
		tools: ["knife"],
		result: {
			kind: "building",
			id: "net"
		}
	},
	palisade: {
		category: "defence",
		purpose: "Odcinek muru z pali. Następne same się do niego dostawiają. Zatrzymuje ludzi, zwierzęta i oszczepy.",
		work: 36,
		requirements: {
			wood: 2,
			twine: 1
		},
		tools: ["axe"],
		result: {
			kind: "building",
			id: "palisade"
		}
	},
	gate: {
		category: "defence",
		purpose: "Przejście w palisadzie. Ty i twoi ludzie przechodzicie, a obcy muszą ją wyważyć.",
		work: 54,
		requirements: {
			wood: 2,
			plank: 2,
			rope: 1
		},
		tools: ["axe", "hammer"],
		result: {
			kind: "building",
			id: "gate"
		}
	},
	spikes: {
		category: "defence",
		purpose: "Kto na nie wbiegnie, ten się rani i zwalnia. Ty możesz przejść ostrożnie.",
		work: 36,
		requirements: {
			stick: 6,
			twine: 1
		},
		or: [{
			sharpStick: 4,
			twine: 1
		}],
		tools: ["knife"],
		result: {
			kind: "building",
			id: "spikes"
		}
	},
	watchtower: {
		category: "defence",
		purpose: "Wejdziesz na nią po drabinie i postrzelasz z góry z łuku, a nikt cię tam nie dosięgnie. Łodzie widać z niej dwa razy wcześniej, a podczas najazdu ktoś z twoich ludzi strzela z niej z łuku.",
		work: 90,
		requirements: {
			trunk: 4,
			plank: 6,
			rope: 4
		},
		tools: ["axe", "hammer"],
		result: {
			kind: "building",
			id: "watchtower"
		}
	},
	bell: {
		category: "defence",
		purpose: "Bije, gdy widać łodzie. Słychać go na całej wyspie, także przez sen.",
		work: 45,
		requirements: {
			metal: 2,
			wood: 2,
			rope: 1
		},
		tools: ["hammer"],
		result: {
			kind: "building",
			id: "bell"
		}
	},
	cookedFish: {
		category: "food",
		purpose: "Syci bardziej niż surowa, leczy i się nie psuje. Nadaje się na zapas.",
		work: 20,
		requirements: { fish: 1 },
		station: "campfire",
		result: {
			kind: "item",
			id: "cookedFish"
		}
	},
	cookedLobster: {
		category: "food",
		purpose: "Syci najlepiej ze wszystkiego, co robisz przy ognisku.",
		work: 20,
		requirements: { lobster: 1 },
		station: "fireRing",
		result: {
			kind: "item",
			id: "cookedLobster"
		}
	},
	roastMeat: {
		category: "food",
		purpose: "Syci dwa razy bardziej niż surowe i się nie psuje.",
		work: 20,
		requirements: { meat: 1 },
		station: "spit",
		result: {
			kind: "item",
			id: "roastMeat"
		}
	},
	skewers: {
		category: "food",
		purpose: "Mięso z warzywem albo owocem. Z jednego kawałka mięsa są dwie porcje.",
		work: 24,
		requirements: {
			meat: 1,
			sweetPotato: 1
		},
		or: [{
			meat: 1,
			corn: 1
		}, {
			meat: 1,
			pineapple: 1
		}],
		count: 2,
		station: "spit",
		result: {
			kind: "item",
			id: "skewers"
		}
	},
	boiledWater: {
		category: "food",
		purpose: "Poi dwa razy lepiej niż surowa.",
		work: 9,
		requirements: { rawWater: 1 },
		tools: ["pot"],
		station: "fireRing",
		result: {
			kind: "item",
			id: "water"
		}
	},
	smokedFish: {
		category: "food",
		purpose: "Syci najbardziej i się nie psuje.",
		work: 27,
		requirements: {
			fish: 1,
			stick: 1
		},
		tools: ["knife"],
		station: "oven",
		result: {
			kind: "item",
			id: "smokedFish"
		}
	},
	smokedMeat: {
		category: "food",
		purpose: "Mięso na długą drogę. Nie psuje się.",
		work: 40,
		requirements: {
			meat: 2,
			stick: 2
		},
		count: 2,
		tools: ["knife"],
		station: "oven",
		result: {
			kind: "item",
			id: "smokedMeat"
		}
	},
	cornBread: {
		category: "food",
		purpose: "Chleb z kukurydzy, który się nie psuje.",
		work: 36,
		requirements: {
			corn: 2,
			water: 1
		},
		or: [{
			corn: 2,
			rawWater: 1
		}],
		count: 3,
		station: "oven",
		result: {
			kind: "item",
			id: "cornBread"
		}
	},
	roast: {
		category: "food",
		purpose: "Duża pieczeń na kilka ciepłych posiłków.",
		work: 54,
		requirements: {
			meat: 2,
			sweetPotato: 2
		},
		count: 4,
		tools: ["knife"],
		station: "oven",
		result: {
			kind: "item",
			id: "roast"
		}
	},
	driedFruit: {
		category: "food",
		purpose: "Świeże owoce psują się w nocy, a suszone nie.",
		work: 18,
		requirements: { banana: 2 },
		or: [
			{ mango: 2 },
			{ pineapple: 2 },
			{ berries: 2 }
		],
		count: 2,
		tools: ["knife"],
		station: "dryer",
		result: {
			kind: "item",
			id: "driedFruit"
		}
	},
	fruitSalad: {
		category: "food",
		purpose: "Syci i poi.",
		work: 18,
		requirements: {
			banana: 1,
			mango: 1,
			pineapple: 1
		},
		count: 2,
		tools: ["knife"],
		station: "kitchen",
		result: {
			kind: "item",
			id: "fruitSalad"
		}
	},
	stew: {
		category: "food",
		purpose: "Dwie duże porcje z jednej ryby.",
		work: 36,
		requirements: {
			fish: 1,
			coconut: 1,
			water: 1
		},
		or: [{
			fish: 1,
			coconut: 1,
			rawWater: 1
		}],
		count: 2,
		tools: ["knife"],
		station: "tripod",
		result: {
			kind: "item",
			id: "stew"
		}
	},
	compote: {
		category: "food",
		purpose: "Picie na zapas, które się nie psuje.",
		work: 27,
		requirements: {
			mango: 2,
			water: 1
		},
		or: [
			{
				mango: 2,
				rawWater: 1
			},
			{
				banana: 2,
				water: 1
			},
			{
				banana: 2,
				rawWater: 1
			},
			{
				pineapple: 2,
				water: 1
			},
			{
				pineapple: 2,
				rawWater: 1
			}
		],
		count: 2,
		station: "tripod",
		result: {
			kind: "item",
			id: "compote"
		}
	},
	bakedPotato: {
		category: "food",
		purpose: "Z jednej grządki są 4 bataty.",
		work: 14,
		requirements: { sweetPotato: 1 },
		station: "campfire",
		result: {
			kind: "item",
			id: "bakedPotato"
		}
	},
	roastedCorn: {
		category: "food",
		purpose: "Z jednej grządki są 4 kolby.",
		work: 11,
		requirements: { corn: 1 },
		station: "campfire",
		result: {
			kind: "item",
			id: "roastedCorn"
		}
	},
	soup: {
		category: "food",
		purpose: "Syci i poi.",
		work: 27,
		requirements: {
			sweetPotato: 1,
			corn: 1,
			water: 1
		},
		or: [{
			sweetPotato: 1,
			corn: 1,
			rawWater: 1
		}],
		count: 2,
		tools: ["knife"],
		station: "tripod",
		result: {
			kind: "item",
			id: "soup"
		}
	},
	fishSoup: {
		category: "food",
		purpose: "Rozgrzewa: stamina wraca po niej szybciej.",
		work: 32,
		requirements: {
			fish: 1,
			sweetPotato: 1,
			water: 1
		},
		or: [
			{
				fish: 1,
				sweetPotato: 1,
				rawWater: 1
			},
			{
				fish: 1,
				corn: 1,
				water: 1
			},
			{
				fish: 1,
				corn: 1,
				rawWater: 1
			}
		],
		count: 2,
		tools: ["knife"],
		station: "tripod",
		result: {
			kind: "item",
			id: "fishSoup"
		}
	},
	hunterStew: {
		category: "food",
		purpose: "Najbardziej rozgrzewa i leczy. Stamina wraca po nim szybciej.",
		work: 40,
		requirements: {
			meat: 1,
			sweetPotato: 1,
			water: 1
		},
		or: [
			{
				meat: 1,
				sweetPotato: 1,
				rawWater: 1
			},
			{
				meat: 1,
				corn: 1,
				water: 1
			},
			{
				meat: 1,
				corn: 1,
				rawWater: 1
			}
		],
		count: 2,
		tools: ["knife"],
		station: "tripod",
		result: {
			kind: "item",
			id: "hunterStew"
		}
	},
	saltedFish: {
		category: "food",
		purpose: "Zapas bez ognia: ryba w soli się nie psuje.",
		work: 18,
		requirements: {
			fish: 2,
			salt: 1
		},
		count: 2,
		tools: ["knife"],
		result: {
			kind: "item",
			id: "saltedFish"
		}
	},
	saltedMeat: {
		category: "food",
		purpose: "Mięso w soli, wysuszone na wietrze. Nie psuje się.",
		work: 24,
		requirements: {
			meat: 2,
			salt: 1
		},
		count: 2,
		tools: ["knife"],
		station: "dryer",
		result: {
			kind: "item",
			id: "saltedMeat"
		}
	},
	jam: {
		category: "food",
		purpose: "Owoce na zapas, syci bardziej niż suszone.",
		work: 32,
		requirements: {
			berries: 3,
			jar: 1
		},
		or: [
			{
				banana: 3,
				jar: 1
			},
			{
				mango: 3,
				jar: 1
			},
			{
				pineapple: 3,
				jar: 1
			}
		],
		count: 2,
		tools: ["pot"],
		station: "kitchen",
		result: {
			kind: "item",
			id: "jam"
		}
	},
	pickles: {
		category: "food",
		purpose: "Warzywa z grządki na długą drogę.",
		work: 20,
		requirements: {
			corn: 2,
			salt: 1,
			jar: 1
		},
		or: [{
			sweetPotato: 2,
			salt: 1,
			jar: 1
		}],
		count: 2,
		tools: ["knife"],
		result: {
			kind: "item",
			id: "pickles"
		}
	},
	pottedMeal: {
		category: "food",
		purpose: "Zupa albo gulasz zamknięte w słoiku się nie psują.",
		work: 14,
		requirements: {
			stew: 1,
			jar: 1
		},
		or: [
			{
				hunterStew: 1,
				jar: 1
			},
			{
				fishSoup: 1,
				jar: 1
			},
			{
				soup: 1,
				jar: 1
			}
		],
		station: "kitchen",
		result: {
			kind: "item",
			id: "pottedMeal"
		}
	}
};
// src/game/data/balance.ts
/** Ile miejsc na rzeczy ma gracz: w kieszeniach i dodatkowo w plecaku. */
var SLOTS = { pockets: 12 };
var START = {
	zone: 0,
	items: [{
		id: "coconut",
		quantity: 2
	}, {
		id: "stick",
		quantity: 3
	}]
};
/** Zegar w minutach od północy. Płynie sam przez całą dobę, także gdy postać stoi albo pracuje. Szybciej idzie tylko podczas snu. */
var CLOCK = {
	dawn: 360,
	dusk: 1200,
	/** Tyle minut gry mija w sekundę, więc doba bez żadnej pracy trwa 20 minut. */
	perSecond: 1.2
};
/** Drewno w ognisku, liczone w minutach gry w ognisku bez kamieni. */
var HEARTH = {
	/** Tyle się mieści, tyle jest od razu po ułożeniu i od kiedy ogień dogasa. */
	holds: 600,
	start: 240,
	low: 60,
	/** Jak szybko się wypala. Kamienie trzymają żar, więc drewna idzie mniej. */
	spends: {
		campfire: 1,
		fireRing: .6,
		spit: .6,
		tripod: .6,
		kitchen: .5
	},
	/** Na ile starcza jeden kawałek. */
	logs: {
		stick: 60,
		branch: 150,
		wood: 400
	},
	/** O tych godzinach dokłada pomocnik, także w nocy. */
	keeps: [
		4,
		8,
		12,
		16,
		20,
		24
	]
};
/** Ile sytości i napojenia zabiera godzina. Stanie męczy najmniej, ciężka praca najbardziej. */
var PER_HOUR = {
	idle: {
		hunger: 3,
		thirst: 2.6
	},
	busy: {
		hunger: 3,
		thirst: 2.6
	},
	walk: {
		hunger: 3.5,
		thirst: 3
	},
	run: {
		hunger: 6,
		thirst: 6
	},
	swim: {
		hunger: 4,
		thirst: 3
	},
	/** Pływanie wpław. */
	paddle: {
		hunger: 6,
		thirst: 4
	},
	light: {
		hunger: 4,
		thirst: 3
	},
	hard: {
		hunger: 10,
		thirst: 7
	},
	sleep: {
		hunger: 1.5,
		thirst: 2
	},
	sleepInShelter: {
		hunger: 1,
		thirst: 1.5
	}
};
/** Stamina wraca sama. Zabierają ją tylko ciężka praca, walka, pływanie, bieg i skoki. */
var STAMINA = {
	/** Tyle przybywa (albo ubywa) przez minutę na zegarze. Stojąc odpoczywa się najszybciej: od zera do pełna w 24 sekundy. Pływając, starcza jej na około 500 metrów. */
	perMinute: {
		idle: 3.5,
		busy: 0,
		walk: 2,
		run: -3.3,
		light: 2,
		hard: 0,
		swim: -.13,
		paddle: -.4,
		sleep: 3.5,
		sleepInShelter: 3.5
	},
	/** Koszt minuty ciężkiej pracy i najdroższej czynności. */
	work: .6,
	most: 45,
	/** Po ciepłym posiłku siły wracają tyle razy szybciej. */
	hearty: 1.35,
	/** Głodny albo spragniony odzyskuje siły tyle razy wolniej. */
	starved: .4
};
/** Tyle zdrowia zabiera godzina z pustym żołądkiem albo bez wody. */
var STARVING = {
	hunger: 2,
	thirst: 3
};
/** Krwawienie i jad: od jak mocnego ciosu i ukąszenia, ile minut trwają, ile zdrowia zabierają na godzinę i poniżej ilu już nie schodzą. */
var AILMENTS = {
	deep: 14,
	bite: 4,
	lasts: {
		bleeding: 180,
		venom: 300
	},
	perHour: {
		bleeding: 3,
		venom: 3
	},
	floor: 10
};
/** Bez sił postać ledwo płynie. */
var TIRED_SPEED = .5;
/** Bieg: ile razy szybszy od chodu, od ilu staminy da się go zacząć i ile razy dalej go słychać. Pełna stamina starcza na około 25 sekund. */
var RUN = {
	pace: 1.65,
	from: 12,
	noise: 1.6
};
/**
* Praca nie przesuwa zegara. Zabiera siły jak dawniej tyle minut wysiłku, ile ma w opisie, a na ekranie trwa kilka sekund:
* ścięcie drzewa (45) 10 sekund, a najdłuższa robota 15.
*/
var JOB = {
	perSecond: 4.5,
	longest: 15
};
var WORK = {
	listen: 20,
	call: 45,
	drink: 5,
	packFood: 2,
	repair: 15,
	embark: 5,
	land: 5,
	dive: 5,
	climbAboard: 5,
	stakeOut: 10,
	demolish: 30,
	takeApart: 10,
	garden: 8
};
/** Prąd w procentach akumulatora. */
var POWER = {
	holds: 100,
	/** Tyle ładuje panel przez godzinę dnia. */
	perHour: {
		sunny: 10,
		cloudy: 5,
		rain: 2.5,
		storm: 1
	},
	/** Zużycie: lampa na godzinę nocy, jedno podlewanie, jeden nasłuch, wezwanie pomocy i pełna latarka. */
	lamp: 4,
	pump: 12,
	radio: 15,
	call: 60,
	flashlight: 25,
	/** Tyle minut światła latarki przybywa na minutę przy panelu. */
	charging: 10,
	/** Długość przewodów w metrach. */
	reach: 25
};
/** Światło w jaskiniach i ruinach. */
var LIGHT = {
	/** Tyle minut pali się jedna pochodnia, czyli trochę ponad dwie minuty marszu. W dzień na zewnątrz jest zgaszona. */
	torch: 150,
	/** Bateria w latarce starcza na cztery pochodnie. */
	battery: 600,
	/** Od tylu minut gra ostrzega, że światło się kończy. */
	low: 30
};
/** Marsz po ciemku: szansa w procentach na każdą minutę i obrażenia. */
var DARK = {
	chance: 6,
	minDamage: 3,
	maxDamage: 8
};
/** Zbieracz deszczówki: ile porcji mieści i ile przybywa o świcie w deszczowy i w suchy dzień (z rosy). */
var COLLECTOR = {
	holds: 6,
	rain: 4,
	dew: 1
};
/** Burze: najwcześniejszy dzień pierwszej i co ile dni przychodzą następne. */
var STORM = {
	first: 3,
	every: [4, 6],
	/** O ile wolniej tratwa płynie i skręca podczas burzy i jak szybko znosi ją wiatr, w metrach na sekundę. */ speed: .65,
	turning: .5,
	drift: 1.9
};
var SEA = {
	/** Uszkodzenia kadłuba: uderzenie w skałę od lekkiego do bardzo mocnego. */
	minHit: 4,
	maxHit: 28,
	/** Uderzenie przy tej prędkości jest najmocniejsze. */
	hitSpeed: 13,
	/** Burza na morzu niszczy kadłub: tyle na minutę żeglugi i tyle w nocy. */
	stormPerMinute: .5,
	stormNight: 20,
	/** Obrażenia rozbitka, któremu zatonęła łódź. */
	wreckDamage: 25,
	/** Bak i jeden kanister, w minutach zegara z włączonym silnikiem. Kanister to około trzech minut rejsu. */
	tank: 480,
	can: 240,
	/** Tyle kadłuba naprawia jedna kłoda. */
	repairPerWood: 15
};
/**
* Erupcje wulkanu. Dni to przedział losowania, a minuty liczy zegar gry (1,2 na sekundę), więc deszcz kamieni trwa niewiele ponad minutę.
* `house` to szansa trafienia w dom, a `rocks` przerwa w sekundach między kamieniami wokół gracza, zależnie od odległości od krateru.
*/
var ERUPTION = {
	first: [5, 7],
	pause: [6, 9],
	migrated: 4,
	/** Ziemia drży tyle minut wcześniej i drugi raz tuż przed wybuchem. */
	warning: 180,
	last: 45,
	lasts: 90,
	strikeAt: 30,
	house: [
		{
			within: 900,
			chance: 70
		},
		{
			within: 2400,
			chance: 50
		},
		{
			within: 1e400,
			chance: 35
		}
	],
	/** Najwyżej tyle części dachu ginie za jednym razem. */
	roof: 3,
	rocks: [
		{
			within: 700,
			pause: 2.4
		},
		{
			within: 2400,
			pause: 5
		},
		{
			within: 1e400,
			pause: 8
		}
	],
	hit: {
		direct: {
			within: 1.7,
			damage: 12
		},
		near: {
			within: 3.2,
			damage: 5
		}
	},
	/** Szansa, że po kamieniu coś zostanie, i że będzie to obsydian. */
	leaves: 40,
	obsidian: 35,
	/** Obsydianowe skały po erupcji: ile na heks w takiej odległości od krateru. Po `sinks` dniach zapadają się w ziemię, a po `gone` już ich nie ma. */
	boulders: [
		{
			within: 700,
			count: 5
		},
		{
			within: 2400,
			count: 2
		},
		{
			within: 1e400,
			count: 1
		}
	],
	sinks: 12,
	gone: 24
};
/** Noszenie pnia w obu rękach: z tylu metrów się go podnosi i obrabia, i jaka część zwykłego chodu zostaje. */
var HANDS = {
	reach: 2.6,
	pace: .68
};
// src/game/ailments.ts
var kinds = Object.keys(AILMENTS.lasts);
/** Ciosy, od których się nie krwawi: jad, wypadki i wszystko, na co nie pomaga pancerz. */
var BLUNT = /* @__PURE__ */ new Set([
	"snake",
	"treeSnake",
	"viper",
	"spider",
	"jellyfish",
	"vent",
	"eruption",
	"dark",
	"sea",
	"drowning",
	"worn",
	"storm",
	"hunger",
	"thirst"
]);
var VENOM = /* @__PURE__ */ new Set([
	"snake",
	"treeSnake",
	"viper",
	"spider"
]);
/** Jaka dolegliwość zostaje po takiej ranie. */
var ailmentOf = (cause, amount) => VENOM.has(cause) ? amount >= AILMENTS.bite ? "venom" : null : !BLUNT.has(cause) && amount >= AILMENTS.deep ? "bleeding" : null;
function fallIll(turn, kind) {
	const { state } = turn, fresh = !state.ailments?.[kind];
	state.ailments = {
		...state.ailments,
		[kind]: AILMENTS.lasts[kind]
	};
	if (fresh) turn.events.push({
		type: "ailing",
		kind
	});
}
function cure(turn, cured) {
	const { ailments } = turn.state;
	for (const kind of cured) if (ailments?.[kind]) {
		delete ailments[kind];
		turn.events.push({
			type: "cured",
			kind
		});
	}
	if (ailments && Object.keys(ailments).length === 0) delete turn.state.ailments;
}
/** Mija czas: dolegliwości zabierają zdrowie, ale same nigdy nie zabijają. */
function ail(turn, minutes) {
	const { state } = turn;
	for (const kind of kinds) {
		const left = state.ailments?.[kind];
		if (!left) continue;
		state.health = Math.max(Math.min(state.health, AILMENTS.floor), state.health - AILMENTS.perHour[kind] * Math.min(left, minutes) / 60);
		if (left > minutes) state.ailments[kind] = left - minutes;
		else cure(turn, [kind]);
	}
}
// src/game/data/liquids.ts
/** Ile porcji wody mieści jedno naczynie. */
var vessels = {
	coconutCup: 1,
	pot: 2,
	canister: 4,
	bucket: 5
};
var waters = ["water", "rawWater"];
// src/game/data/upkeep.ts
var UPKEEP = {
	/** Od tylu punktów stanu w dół broń bije, a pancerz chroni słabiej. Tuż przed końcem zostaje im taka część siły. */
	dull: 40,
	weakest: .6,
	/** Jeden kamień dodaje tyle punktów, ale nie zaostrzy powyżej tego stanu. */
	stone: 1,
	hone: 25,
	honeTo: 60,
	honeWork: 9,
	/** Naprawa w warsztacie dodaje tyle punktów, aż do pełnego stanu. */
	mend: 60,
	mendWork: 27,
	/** Najlepszy stan zwykłego i metalowego narzędzia. */
	full: 100,
	metal: 300,
	/** Metalowa i obsydianowa broń bije tyle razy mocniej, dopóki ma ponad `full` punktów stanu. */
	keen: 1.25
};
// src/game/armour.ts
var armourSlots = [
	"body",
	"head",
	"feet"
];
/** Punkty stanu: 100 to nowa zwykła rzecz, 300 nowe metalowe narzędzie, a 0 to złamana. */
var conditionOf = ({ wear = 0 }) => Math.max(0, UPKEEP.full - wear);
/** Jaka część siły ciosu albo ochrony została rzeczy o tym stanie. */
var bite = (condition) => condition > UPKEEP.full ? UPKEEP.keen : condition >= UPKEEP.dull ? 1 : UPKEEP.weakest + (1 - UPKEEP.weakest) * (condition / UPKEEP.dull);
/** Ile procent rany zatrzymuje to, co gracz ma na sobie. */
var protection = (state) => armourSlots.reduce((sum, slot) => {
	const one = state.worn?.[slot];
	return sum + (one ? items[one.id].guard.blocks * bite(conditionOf(one)) : 0);
}, 0);
var guards = (state) => armourSlots.flatMap((slot) => {
	const one = state.worn?.[slot];
	return one ? [items[one.id].guard] : [];
});
/** Dodatkowe miejsca w kieszeniach. */
var pocketsOf = (state) => guards(state).reduce((sum, { pockets = 0 }) => sum + pockets, 0);
var isStormProof = (state) => guards(state).some(({ storm }) => storm);
/** Jaka część rany zostaje po ukąszeniu przez but. */
var biteLeft = (state) => guards(state).reduce((left, { snakes = 1 }) => left * snakes, 1);
// src/game/data/stores.ts
var stores = {
	basket: {
		name: "Kosz",
		icon: "🧺",
		slots: 6,
		size: .45
	},
	chest: {
		name: "Skrzynia",
		icon: "📦",
		slots: 16,
		size: .6
	},
	strongChest: {
		name: "Wzmocniona skrzynia",
		icon: "🧳",
		slots: 28,
		size: .7
	},
	woodBarrel: {
		name: "Drewniana beczka",
		icon: "🍶",
		slots: 1,
		holds: {
			water: 20,
			rawWater: 20
		},
		size: .45
	},
	metalBarrel: {
		name: "Metalowa beczka",
		icon: "🛢️",
		slots: 1,
		holds: {
			water: 40,
			rawWater: 40,
			fuel: 12,
			crude: 24
		},
		size: .45
	},
	/** Mebel, w którym nic się nie trzyma. */
	bunk: {
		name: "Łóżko",
		icon: "🛏️",
		slots: 0,
		size: .75
	},
	/** Najprostsze łóżko, dla pracownika. */
	cot: {
		name: "Posłanie",
		icon: "🛏️",
		slots: 0,
		size: .75
	},
	/** Dół wyłożony kamieniami. Chłodzi, ale nie da się go przesunąć. */
	cellar: {
		name: "Piwniczka",
		icon: "🧊",
		slots: 12,
		size: .8
	},
	/** Wspólne pojemniki: biorą z nich i odkładają do nich pracownicy. */
	granary: {
		name: "Spichlerz",
		icon: "🌾",
		slots: 24,
		size: 1.15
	},
	woodshed: {
		name: "Składzik",
		icon: "🪵",
		slots: 24,
		size: 1
	},
	/** To, co miał przy sobie poprzedni rozbitek. */
	bundle: {
		name: "Rzeczy rozbitka",
		icon: "🎒",
		slots: 40,
		size: .45
	},
	/** Stalowa kratownica z wraku. Nie da się jej nosić, tylko pchać i holować. */
	girder: {
		name: "Segment masztu",
		icon: "🏗️",
		slots: 0,
		size: .8
	}
};
var isBed = (kind) => kind === "bunk" || kind === "cot";
// src/game/parts.ts
var needsList = (needs) => Object.entries(needs);
var STOREY = 2.7;
/** Parter i trzy piętra. */
var LEVELS = [
	0,
	1,
	2,
	3
];
/** Kierunki na planie: w górę, w prawo, w dół, w lewo. */
var ways = [
	[0, -1],
	[1, 0],
	[0, 1],
	[-1, 0]
];
/** Z czego jest gotowa część. */
var madeOf = (house, id) => house.made?.[id] ?? "wood";
var cellAt = (c, r) => c < 0 || r < 0 || c >= 5 || r >= 5 ? -1 : r * 5 + c;
var column$1 = (cell) => cell % 5;
var row = (cell) => Math.floor(cell / 5);
var neighbour = (cell, way) => cellAt(column$1(cell) + ways[way][0], row(cell) + ways[way][1]);
/** Krawędź pola po danej stronie: `h` leży nad polem, `v` po jego lewej. Ta sama ściana ma jedną nazwę z obu stron. */
function edgeOf(cell, way) {
	const c = column$1(cell), r = row(cell);
	return way === 0 ? `h${c},${r}` : way === 2 ? `h${c},${r + 1}` : way === 3 ? `v${c},${r}` : `v${c + 1},${r}`;
}
/** Nazwy krawędzi rozkładamy raz, bo plan czyta je bardzo często. */
var parts = new Map([..."hv"].flatMap((side) => Array.from({ length: 36 }, (_, i) => {
	const c = i % 6, r = Math.floor(i / 6), across = side === "h";
	return [`${side}${c},${r}`, {
		across,
		c,
		r,
		before: across ? cellAt(c, r - 1) : cellAt(c - 1, r),
		after: cellAt(c, r)
	}];
})));
var edgeParts = (edge) => parts.get(edge);
/** Środek pola względem środka planu, w metrach. */
var cellCenter = (cell) => ({
	x: (column$1(cell) - 2) * 3,
	z: (row(cell) - 2) * 3
});
/** Końce ściany względem środka planu. */
function edgeEnds(edge) {
	const { across, c, r } = edgeParts(edge), half = 2.5, a = {
		x: (c - half) * 3,
		z: (r - half) * 3
	};
	return [a, across ? {
		x: a.x + 3,
		z: a.z
	} : {
		x: a.x,
		z: a.z + 3
	}];
}
var emptyPlan = () => ({
	rooms: [
		[],
		[],
		[],
		[]
	],
	edges: [
		{},
		{},
		{},
		{}
	],
	stairs: [
		null,
		null,
		null,
		null
	]
});
var inside = (plan, level, cell) => cell >= 0 && plan.rooms[level].includes(cell);
var allEdges = [...new Set(Array.from({ length: 25 }, (_, cell) => [
	0,
	1,
	2,
	3
].map((way) => edgeOf(cell, way))).flat())];
/** Schody, które wychodzą na ten poziom z dołu i zostawiają w podłodze dziurę. Drabina ma tylko klapę. */
function holeAt(plan, level) {
	const rise = level > 0 ? plan.stairs[level - 1] : null;
	return rise && !rise.ladder ? rise : null;
}
var jointOf = (level, edge) => `${level}:${edge}`;
/** Czy po drugiej stronie zewnętrznej krawędzi stoi sąsiedni dom. */
var isJoint = (plan, level, edge) => plan.joints?.includes(jointOf(level, edge)) ?? false;
/** Co stoi na krawędzi, gdy gracz niczego nie wybrał: na zewnątrz ściana, między pokojami przejście, wokół klatki schodowej balustrada. */
function defaultEdge(plan, level, edge) {
	const { before, after } = edgeParts(edge), a = inside(plan, level, before), b = inside(plan, level, after);
	if (!a && !b) return null;
	if (!a || !b) return "wall";
	const hole = holeAt(plan, level);
	if (hole && (before === hole.cell || after === hole.cell)) return edge === edgeOf(hole.cell, hole.way) ? "open" : "rail";
	return "open";
}
function edgeKind(plan, level, edge) {
	const usual = defaultEdge(plan, level, edge);
	return usual === null ? null : plan.edges[level][edge] ?? usual;
}
var isOuter = (plan, level, edge) => {
	const { before, after } = edgeParts(edge);
	return inside(plan, level, before) !== inside(plan, level, after);
};
/** Czy schody albo drabina się tu zmieszczą. Schody chcą pokoju przed sobą i za sobą, a drabina pełnej ściany. */
function riseFits(plan, level, { cell, way, ladder }) {
	if (level === 3) return false;
	const free = (one) => inside(plan, level, one) && one !== holeAt(plan, level)?.cell;
	return ladder ? free(cell) && edgeKind(plan, level, edgeOf(cell, way)) === "wall" : [
		cell,
		neighbour(cell, way),
		neighbour(cell, (way + 2) % 4)
	].every(free);
}
/** Usuwa z planu to, co straciło sens po zmianie: piętro bez parteru, ściany w powietrzu, schody donikąd. */
function tidy(plan) {
	const next = {
		...emptyPlan(),
		...plan.material && { material: plan.material }
	};
	for (const level of LEVELS) {
		const below = level > 0 ? level - 1 : null, rise = below === null ? null : next.stairs[below];
		const wanted = [...plan.rooms[level], ...rise ? [rise.cell, ...rise.ladder ? [] : [neighbour(rise.cell, rise.way)]] : []];
		next.rooms[level] = [...new Set(wanted)].filter((cell) => below === null || next.rooms[below].includes(cell)).sort((a, b) => a - b);
		const joints = plan.joints?.filter((name) => name.startsWith(`${level}:`) && isOuter(next, level, name.slice(2))) ?? [];
		if (joints.length) next.joints = [...next.joints ?? [], ...joints.sort()];
		const hole = holeAt(next, level);
		for (const edge of allEdges) {
			const kind = plan.edges[level][edge], usual = defaultEdge(next, level, edge), joined = isJoint(next, level, edge);
			if (kind === void 0 || usual === null || kind === usual) continue;
			if (hole && edge === edgeOf(hole.cell, hole.way)) continue;
			if (level > 0 && !joined && (usual === "wall" || usual === "rail") && (kind === "door" || kind === "open")) continue;
			if (kind === "rail" && !(level > 0 && usual === "wall")) continue;
			next.edges[level][edge] = kind;
		}
		const up = plan.stairs[level];
		if (up && riseFits(next, level, up)) next.stairs[level] = {
			cell: up.cell,
			way: up.way,
			...up.ladder && { ladder: true }
		};
	}
	return next;
}
var wallsOf = (plan, level) => allEdges.flatMap((edge) => {
	const kind = edgeKind(plan, level, edge);
	return kind && kind !== "open" ? [{
		edge,
		kind
	}] : [];
});
/** Pola przykryte dachem na danym poziomie. */
var roofCells = (plan, level) => plan.rooms[level].filter((cell) => level === 3 || !plan.rooms[level + 1].includes(cell));
/** Nazwa części, którą wchodzi się z tego poziomu wyżej. */
var riseId = (level, { cell, way, ladder }) => `${ladder ? "ladder" : "stairs"}${way}:${cell}${level ? `@${level}` : ""}`;
/** Wszystkie części domu w kolejności budowania. */
function piecesOf(plan) {
	const pieces = [];
	const add = (kind, level, cell, edge) => pieces.push({
		id: `${kind}${level}:${edge ?? cell}`,
		kind,
		level,
		cell,
		...edge !== void 0 && { edge }
	});
	for (const level of LEVELS) {
		const hole = holeAt(plan, level), rise = plan.stairs[level];
		for (const cell of plan.rooms[level]) if (cell !== hole?.cell) add("floor", level, cell);
		for (const { edge, kind } of wallsOf(plan, level)) add(kind, level, Math.max(edgeParts(edge).before, edgeParts(edge).after), edge);
		if (rise) pieces.push({
			id: riseId(level, rise),
			kind: rise.ladder ? "ladder" : "stairs",
			level,
			cell: rise.cell
		});
	}
	for (const level of LEVELS) for (const cell of roofCells(plan, level)) add("roof", level, cell);
	return pieces;
}
/** Pola, na które można przejść z danego, gdy `open` przepuszcza przez krawędź. Schody łączą oba poziomy. */
function onward(plan, { level, cell }, open) {
	const up = plan.stairs[level], down = level > 0 ? plan.stairs[level - 1] : null, found = [];
	if (up?.cell === cell) found.push({
		level: level + 1,
		cell
	});
	if (down?.cell === cell) found.push({
		level: level - 1,
		cell
	});
	const steps = [...up && !up.ladder ? [{
		cell: up.cell,
		along: (up.way + 2) % 4
	}] : [], ...down && !down.ladder ? [{
		cell: down.cell,
		along: down.way
	}] : []];
	for (let way = 0; way < 4; way++) {
		const next = neighbour(cell, way);
		if (!inside(plan, level, next) || !open(level, edgeOf(cell, way))) continue;
		if (steps.some((one) => cell === one.cell && way !== one.along || next === one.cell && way !== (one.along + 2) % 4)) continue;
		found.push({
			level,
			cell: next
		});
	}
	return found;
}
/** Punkt mapy we współrzędnych planu i z powrotem. */
function toPlan({ x, z, turn }, p) {
	const dx = p.x - x, dz = p.z - z, sin = Math.sin(turn), cos = Math.cos(turn);
	return {
		x: dx * cos - dz * sin,
		z: dx * sin + dz * cos
	};
}
function fromPlan({ x, z, turn }, p) {
	const sin = Math.sin(turn), cos = Math.cos(turn);
	return {
		x: x + p.x * cos + p.z * sin,
		z: z - p.x * sin + p.z * cos
	};
}
/** Pole siatki pod punktem mapy albo -1. */
function cellUnder(place, p) {
	const local = toPlan(place, p);
	return cellAt(Math.floor(local.x / 3 + 2.5), Math.floor(local.z / 3 + 2.5));
}
var cells = (left, top, width, height) => Array.from({ length: width * height }, (_, i) => cellAt(left + i % width, top + Math.floor(i / width)));
var ready$1 = (rooms, edges, stairs = []) => tidy({
	rooms: LEVELS.map((level) => rooms[level] ?? []),
	edges: LEVELS.map((level) => edges[level] ?? {}),
	stairs: LEVELS.map((level) => stairs[level] ?? null)
});
ready$1([cells(2, 2, 1, 1)], [{
	"h2,3": "door",
	"v3,2": "window"
}]), ready$1([cells(1, 1, 2, 2)], [{
	"h1,3": "door",
	"h2,3": "window",
	"v1,1": "window",
	"h2,1": "window"
}]), ready$1([cells(1, 1, 3, 2), cells(1, 1, 3, 2)], [{
	"h2,3": "door",
	"h1,3": "window",
	"h3,3": "window",
	"v4,2": "window"
}, {
	"h1,3": "window",
	"h2,3": "rail",
	"h3,3": "window",
	"v1,2": "window"
}], [{
	cell: cellAt(2, 1),
	way: 1
}]), ready$1([
	cells(2, 2, 1, 1),
	cells(2, 2, 1, 1),
	cells(2, 2, 1, 1)
], [
	{ "h2,3": "door" },
	{ "h2,3": "window" },
	{
		"h2,2": "window",
		"h2,3": "window",
		"v2,2": "window",
		"v3,2": "window"
	}
], [{
	cell: cellAt(2, 2),
	way: 0,
	ladder: true
}, {
	cell: cellAt(2, 2),
	way: 1,
	ladder: true
}]);
// src/game/joining.ts
/** Tyle może się różnić ustawienie, żeby dalej liczyło się jako równe. */
var CLOSE = .05;
var QUARTER = Math.PI / 2;
/** Czy oba domy leżą na tej samej siatce pól. */
function aligned(a, b) {
	const turned = (a.turn - b.turn) / QUARTER, off = toPlan(a, b);
	return Math.hypot(off.x, off.z) < 22.5 && Math.abs(turned - Math.round(turned)) < .01 && [off.x, off.z].every((v) => Math.abs(v / 3 - Math.round(v / 3)) < CLOSE);
}
/** Czy domy zachodzą na siebie. */
var overlaps = (a, b) => a.plan.rooms[0].some((cell) => b.plan.rooms[0].includes(cellUnder(b.place, fromPlan(a.place, cellCenter(cell)))));
/** Pokój sąsiedniego domu za daną ścianą. Null, gdy jest tam dwór. */
function beside(houses, from, level, cell, way) {
	const o = cellCenter(cell), step = ways[way], here = fromPlan(from.place, o), there = fromPlan(from.place, {
		x: o.x + step[0] * 3,
		z: o.z + step[1] * 3
	});
	for (const house of houses) {
		if (house === from || !aligned(from.place, house.place)) continue;
		const next = cellUnder(house.place, there);
		if (!house.plan.rooms[level].includes(next)) continue;
		const p = toPlan(house.place, here), q = cellCenter(next), back = ways.findIndex(([dx, dz]) => Math.hypot(q.x + dx * 3 - p.x, q.z + dz * 3 - p.z) < .5);
		if (back >= 0) return {
			house,
			cell: next,
			way: back,
			edge: edgeOf(next, back)
		};
	}
	return null;
}
function coverAt(from, level, cell, houses = [from]) {
	const sets = /* @__PURE__ */ new Map(), has = (house, id) => {
		let set = sets.get(house);
		if (!set) sets.set(house, set = new Set(house.built));
		return set.has(id);
	};
	const roofed = ({ house, level, cell }) => LEVELS.some((one) => one >= level && has(house, `roof${one}:${cell}`) || one > level && has(house, `floor${one}:${cell}`));
	const start = {
		house: from,
		level,
		cell
	};
	if (!from.plan.rooms[level].includes(cell) || !roofed(start)) return null;
	/** Gotowa ściana albo drzwi na krawędzi. */
	const barrier = (house, level, edge) => {
		const kind = edgeKind(house.plan, level, edge);
		return kind !== null && kind !== "open" && has(house, `${kind}${level}:${edge}`);
	};
	const next = ({ house, level, cell }, way) => house.plan.joints && isJoint(house.plan, level, edgeOf(cell, way)) ? beside(houses, house, level, cell, way) : null;
	const rooms = [start], add = (room) => {
		if (!rooms.some((one) => one.house === room.house && one.level === room.level && one.cell === room.cell)) rooms.push(room);
	};
	for (const room of rooms) {
		const { house, level } = room;
		for (const spot of onward(house.plan, room, (level, edge) => !barrier(house, level, edge))) add({
			house,
			...spot
		});
		for (let way = 0; way < 4; way++) {
			const other = next(room, way);
			if (other && !barrier(house, level, edgeOf(room.cell, way)) && !barrier(other.house, level, other.edge)) add({
				house: other.house,
				level,
				cell: other.cell
			});
		}
	}
	/** Ściany parteru, za którymi jest dwór. Na piętro i tak nic nie wskoczy. */
	const outside = (room) => room.level > 0 ? [] : [
		0,
		1,
		2,
		3
	].filter((way) => !room.house.plan.rooms[0].includes(neighbour(room.cell, way)) && !next(room, way)).map((way) => edgeOf(room.cell, way));
	if (!rooms.every((room) => roofed(room) && outside(room).every((edge) => barrier(room.house, 0, edge)))) return "roofed";
	return rooms.some((room) => outside(room).some((edge) => madeOf(room.house, `${edgeKind(room.house.plan, 0, edge)}0:${edge}`) === "palm")) ? "frail" : "closed";
}
/** Numery pól idą rzędami osobno w lewej i prawej połowie, więc dawne tratwy z pięciu kolumn mają te same numery co zawsze. */
var HALF$1 = 30;
var deckAt = (c, r) => c < 0 || r < 0 || c >= 10 || r >= 6 ? -1 : Math.floor(c / 5) * HALF$1 + r * 5 + c % 5;
var column = (cell) => Math.floor(cell / HALF$1) * 5 + cell % 5;
var rowOf = (cell) => Math.floor(cell % HALF$1 / 5);
/** Po których burtach pole wystaje na wodę: -1 lewa na planie, 1 prawa. */
var openSides = (deck, cell) => [-1, 1].filter((side) => !deck.includes(deckAt(column(cell) + side, rowOf(cell))));
var openBehind = (deck, cell) => !deck.includes(deckAt(column(cell), rowOf(cell) + 1));
/** Wiosło sięga wody tylko z burty, a ster i silnik tylko z rufy. */
var fits$1 = (deck, cell, kind) => deck.includes(cell) && (kind === "oar" ? openSides(deck, cell).length > 0 : kind === "rudder" || kind === "engine" ? openBehind(deck, cell) : true);
/** Usuwa z planu to, co straciło miejsce. */
function tidyRaft({ deck, strong, tops, bamboo = [], shell = [] }) {
	const sorted = (cells) => [...new Set(cells)].sort((a, b) => a - b), next = sorted(deck), light = sorted(bamboo.filter((cell) => next.includes(cell))), boat = sorted(shell.filter((cell) => next.includes(cell) && !light.includes(cell)));
	return {
		deck: next,
		strong: sorted(strong.filter((cell) => next.includes(cell) && !light.includes(cell) && !boat.includes(cell))),
		tops: Object.fromEntries(Object.entries(tops).filter(([cell, kind]) => fits$1(next, Number(cell), kind))),
		...light.length && { bamboo: light },
		...boat.length && { shell: boat }
	};
}
var hasCabin = (raft) => raft.built.some((id) => id.startsWith("cabin:"));
/** Ile miejsc na rzeczy mają razem gotowe skrzynie na pokładzie. */
var cargoSlots = (raft) => raft.built.filter((id) => id.startsWith("chest:")).length * 12;
var block = (left, top, width, height) => Array.from({ length: width * height }, (_, i) => deckAt(left + i % width, top + Math.floor(i / width)));
var tops = (list) => Object.fromEntries(list.map(([c, r, kind]) => [deckAt(c, r), kind]));
tidyRaft({
	deck: block(1, 3, 2, 2),
	strong: [],
	tops: tops([[
		1,
		3,
		"oar"
	], [
		2,
		3,
		"oar"
	]])
}), tidyRaft({
	deck: block(1, 2, 3, 3),
	strong: [...block(1, 2, 1, 3), ...block(3, 2, 1, 3)],
	tops: tops([
		[
			2,
			2,
			"sail"
		],
		[
			1,
			3,
			"oar"
		],
		[
			2,
			3,
			"cabin"
		],
		[
			3,
			3,
			"oar"
		],
		[
			2,
			4,
			"rudder"
		]
	])
}), tidyRaft({
	deck: block(1, 0, 3, 6),
	strong: [...block(1, 0, 1, 6), ...block(3, 0, 1, 6)],
	tops: tops([
		[
			2,
			0,
			"sail"
		],
		[
			1,
			1,
			"cabin"
		],
		[
			2,
			1,
			"cabin"
		],
		[
			3,
			1,
			"cabin"
		],
		[
			2,
			3,
			"sail"
		],
		[
			1,
			3,
			"oar"
		],
		[
			3,
			3,
			"oar"
		],
		[
			1,
			4,
			"chest"
		],
		[
			3,
			4,
			"chest"
		],
		[
			1,
			5,
			"engine"
		],
		[
			2,
			5,
			"rudder"
		]
	])
});
// src/game/rng.ts
/** Jeden krok algorytmu mulberry32. Czysta funkcja: ten sam stan daje ten sam wynik. */
function nextRandom(state) {
	const next = state + 0x6d2b79f5 >>> 0;
	let t = next;
	t = Math.imul(t ^ t >>> 15, t | 1);
	t ^= t + Math.imul(t ^ t >>> 7, t | 61);
	return {
		value: ((t ^ t >>> 14) >>> 0) / 4294967296,
		state: next
	};
}
/** Wygodna wersja dla generatorów świata i modeli, które nie zapisują stanu. */
function createRng(seed) {
	let state = seed >>> 0;
	return () => {
		const result = nextRandom(state);
		state = result.state;
		return result.value;
	};
}
// src/game/effects.ts
var isNight = (state) => state.minute >= CLOCK.dusk || state.minute < CLOCK.dawn;
/** Czy gracz stoi blisko danego miejsca. */
function isNear({ site, sailing, position }, place) {
	return place !== null && site === null && sailing === null && position !== null && Math.hypot(place.x - position.x, place.z - position.z) <= 12;
}
function hasNearby(state, id) {
	return state.buildings.some((building) => building.id === id && !building.cold && isNear(state, building));
}
/** Czy gracz stoi w swoim domu: `closed` to zamknięty pokój z dachem, `roofed` to sam dach nad głową. */
function houseCover({ site, sailing, position, houses }) {
	if (site !== null || sailing !== null || !position) return null;
	const covers = houses.map((house) => coverAt(house, position.level ?? 0, cellUnder(house.place, position), houses));
	return covers.find((cover) => cover === "closed") ?? covers.find((cover) => cover === "frail") ?? covers.find((cover) => cover) ?? null;
}
/** Co zastępuje prostsze stanowisko: ognisko obkłada się kamieniami i stawia nad nim ruszt, trójnóg ma własne ognisko, a w kuchni jest i ogień, i garnek. */
var better = {
	campfire: [
		"fireRing",
		"spit",
		"tripod",
		"kitchen"
	],
	fireRing: [
		"spit",
		"tripod",
		"kitchen"
	],
	spit: ["tripod", "kitchen"],
	tripod: ["kitchen"]
};
/** Czy wśród tych budowli jest to stanowisko albo lepsze. */
var standsIn = (list, id) => list.some((one) => !one.cold && (one.id === id || (better[id]?.includes(one.id) ?? false)));
/** Czy gracz stoi przy tym stanowisku albo przy lepszym. */
var atStation = (state, id) => hasNearby(state, id) || (better[id] ?? []).some((one) => hasNearby(state, one));
/** Budowle z otwartym ogniem: można przy nich gotować, a stworzenia je omijają. */
var isHearth = (id) => id === "campfire" || (better.campfire?.includes(id) ?? false);
/** Ognisko, trójnóg albo kuchnia, w których naprawdę się pali. */
var burns = ({ id, cold }) => isHearth(id) && !cold;
/** Czy jest czym pracować. Przy trójnogu i w kuchni garnek wisi już nad ogniem. */
var hasTool = (state, id) => countOwned(state, id) > 0 || id === "pot" && atStation(state, "tripod") || id === "knife" && countOwned(state, "shellBlade") > 0;
/** Kajuta tratwy, którą płynie gracz, albo stojącej obok na brzegu. */
var cabinNearby = (state) => state.boats.some((boat, index) => (state.sailing !== null ? index === state.sailing && !state.dive : isNear(state, boat)) && hasCabin(boat));
/** Schronienie albo kajuta w pobliżu, albo dach własnego domu nad głową. */
var isSheltered = (state) => hasNearby(state, "shelter") || cabinNearby(state) || houseCover(state) !== null;
/** Prawda z podaną szansą w procentach. */
function chance({ state }, percent) {
	const roll = nextRandom(state.rng);
	state.rng = roll.state;
	return roll.value * 100 < percent;
}
/** Liczba całkowita z przedziału, razem z końcami. */
function randomInt({ state }, min, max) {
	const roll = nextRandom(state.rng);
	state.rng = roll.state;
	return min + Math.floor(roll.value * (max - min + 1));
}
/** Zmienia wskaźnik w granicach 0-100 i zwraca faktyczną zmianę. */
function changeStat({ state }, stat, delta) {
	const before = state[stat];
	state[stat] = Math.min(100, Math.max(0, before + delta));
	return state[stat] - before;
}
/** Od tylu punktów zużycia gra ostrzega. */
var WORN = 80;
/** Na to pancerz nie pomaga. */
var PIERCING = /* @__PURE__ */ new Set([
	"sea",
	"drowning",
	"worn",
	"storm",
	"hunger",
	"thirst"
]);
/** Kąsa po nogach, więc pomagają na to buty. */
var LOW = /* @__PURE__ */ new Set([
	"snake",
	"viper",
	"spider"
]);
/** Ile z tej rany zostanie po uderzeniu w pancerz. */
var softened = (state, amount, cause) => amount <= 0 || PIERCING.has(cause) || !state.worn ? amount : Math.max(1, Math.round(amount * (1 - protection(state) / 100) * (LOW.has(cause) ? biteLeft(state) : 1)));
/** Rana. Pancerz ją zmniejsza i sam się przy tym zużywa. */
function damage(turn, strength, cause) {
	if (strength <= 0 || turn.state.status !== "playing") return;
	const amount = softened(turn.state, strength, cause), { worn } = turn.state;
	if (worn && !PIERCING.has(cause)) for (const slot of armourSlots) {
		const one = worn[slot];
		if (!one) continue;
		const before = one.wear ?? 0;
		one.wear = before + items[one.id].guard.wear;
		if (one.wear >= 100) {
			delete worn[slot];
			turn.events.push({
				type: "toolBroke",
				itemId: one.id
			});
		} else if (before < WORN && one.wear >= WORN) turn.events.push({
			type: "toolWorn",
			itemId: one.id
		});
	}
	if (worn && Object.keys(worn).length === 0) delete turn.state.worn;
	turn.events.push({
		type: "damaged",
		cause,
		amount: -changeStat(turn, "health", -amount)
	});
	if (turn.state.health === 0) {
		turn.state.status = "lost";
		turn.events.push({
			type: "gameLost",
			cause
		});
		return;
	}
	const ailment = ailmentOf(cause, amount);
	if (ailment) fallIll(turn, ailment);
}
/** Powolna utrata zdrowia z głodu albo pragnienia, bez osobnego zdarzenia co minutę. */
function drain(turn, amount, cause) {
	if (amount <= 0 || turn.state.status !== "playing") return;
	changeStat(turn, "health", -amount);
	if (turn.state.health > 0) return;
	turn.state.status = "lost";
	turn.events.push({
		type: "gameLost",
		cause
	});
}
/** Jaka część rany zostaje, gdy gracz trzyma tę rzecz w ręce. */
var armor = (id) => {
	const { hold } = items[id];
	return typeof hold === "number" ? hold : 1;
};
var countIn = (list, id) => list.reduce((sum, slot) => slot.id === id ? sum + slot.quantity : sum, 0);
/** Ile sztuk gracz ma przy sobie. */
var countItem = (state, id) => countIn(state.inventory, id);
/** Czy gracz trzyma w ręce coś, co świeci. */
var hasLight = (state) => state.hand === "flashlight" && state.charge > 0 || state.hand === "torch" && state.light > 0;
/** Ile miejsc zajmują rzeczy. Duży stos zajmuje kilka. */
var slotsUsed = (list) => list.reduce((sum, { id, quantity }) => sum + Math.ceil(quantity / items[id].stack), 0);
/** Ile jeszcze sztuk zmieści się na liście, która ma podaną liczbę miejsc. */
function roomIn(list, slots, id) {
	const { stack } = items[id], had = countIn(list, id);
	return Math.max(0, slots - slotsUsed(list)) * stack + Math.ceil(had / stack) * stack - had;
}
/** Największy plecak na liście, czyli ten, który gracz nosi. Reszta to zwykły bagaż. */
var packIn = (list) => list.reduce((best, { id }) => (items[id].carry ?? 0) > (best ? items[best].carry : 0) ? id : best, null);
var wornPack = (state) => packIn(state.inventory);
/** Miejsca przy sobie i te już zajęte. Noszony plecak sam nie zajmuje miejsca. */
var room = (list, state) => {
	const pack = packIn(list);
	return {
		slots: SLOTS.pockets + pocketsOf(state) + (pack ? items[pack].carry : 0),
		used: slotsUsed(list) - (pack ? 1 : 0)
	};
};
function bagRoom(state, id) {
	const { slots, used } = room(state.inventory, state), { heavy, carry = 0 } = items[id], pack = wornPack(state);
	if (heavy) return 0;
	if (carry > (pack ? items[pack].carry : 0)) return used + (pack ? 1 : 0) <= SLOTS.pockets + pocketsOf(state) + carry ? 1 : 0;
	return roomIn(state.inventory, slots + (pack ? 1 : 0), id);
}
/** Czy można oddać tę rzecz: noszonego plecaka nie da się zdjąć, dopóki reszta nie zmieści się bez niego. */
function keepsBackpack(state, id) {
	const { inventory } = state;
	if (id !== packIn(inventory)) return true;
	const index = inventory.findIndex((one) => one.id === id), left = inventory.filter((_, i) => i !== index), { slots, used } = room(left, state);
	return packIn(left) === id || used <= slots;
}
/** Dokłada rzeczy do listy bez sprawdzania miejsca. Narzędzia leżą osobno. */
function put(list, id, quantity) {
	const slot = items[id].stack > 1 && list.find((one) => one.id === id);
	if (slot) slot.quantity += quantity;
	else if (items[id].stack > 1) list.push({
		id,
		quantity
	});
	else for (let i = 0; i < quantity; i++) list.push({
		id,
		quantity: 1
	});
}
/** Zabiera z listy najwyżej tyle sztuk i zwraca, ile zabrano. */
function takeFrom(list, id, quantity) {
	let left = quantity;
	for (let i = 0; i < list.length && left > 0; i++) {
		const slot = list[i];
		if (slot.id !== id) continue;
		const taken = Math.min(left, slot.quantity);
		slot.quantity -= taken;
		left -= taken;
		if (slot.quantity === 0) list.splice(i--, 1);
	}
	return quantity - left;
}
/** Ile sztuk zmieści się w pojemniku. Beczka przyjmuje tylko płyny, a nowego nie doleje do innego. */
function roomInBox({ items: list, slots, holds }, id) {
	if (items[id].heavy) return 0;
	if (!holds) return roomIn(list, slots, id);
	return list.some((one) => one.id !== id) ? 0 : (holds[id] ?? 0) - countIn(list, id);
}
/** Ile jeszcze porcji wody zmieści się w naczyniach, które gracz ma przy sobie. */
var waterRoom = (state) => Math.max(0, state.inventory.reduce((sum, { id, quantity }) => sum + (vessels[id] ?? 0) * quantity, 0) - waters.reduce((sum, id) => sum + countItem(state, id), 0));
/** Czy po gotowaniu wody jest więcej, niż mieszczą naczynia. Co gracz już niósł w starym zapisie, to mu zostaje. */
var spills = (before, after) => waters.reduce((sum, id) => sum + countItem(after, id) - countItem(before, id), 0) > waterRoom(before);
/** Pojemniki w zasięgu gracza, od najbliższego. Na morzu tylko te na jego tratwie. */
function containersNearby(state) {
	const { position } = state, away = (place) => position ? Math.hypot(place.x - position.x, place.z - position.z) : 0;
	return [...state.stores.flatMap((store, index) => store.kind !== "girder" && isNear(state, store) ? [{
		away: away(store),
		ref: {
			kind: "store",
			index
		},
		name: stores[store.kind].name,
		icon: stores[store.kind].icon,
		slots: stores[store.kind].slots,
		...stores[store.kind].holds && { holds: stores[store.kind].holds },
		items: store.items
	}] : []), ...state.boats.flatMap((boat, index) => cargoSlots(boat) > 0 && (state.sailing !== null ? index === state.sailing && !state.dive : isNear(state, boat)) ? [{
		away: away(boat),
		ref: {
			kind: "raft",
			index
		},
		name: "Skrzynia na tratwie",
		icon: "🛶",
		slots: cargoSlots(boat),
		items: boat.cargo
	}] : [])].sort((a, b) => a.away - b.away).map(({ away: _, ...one }) => one);
}
/** Segmenty masztu leżące obok gracza, jako numery w `stores`. */
var girdersNearby = (state) => state.stores.flatMap((one, index) => one.kind === "girder" && isNear(state, one) ? [index] : []);
/** Ciężkie rzeczy leżące na ziemi w zasięgu rąk, od najbliższej, jako numery w `dropped`. */
function heavyNearby({ position, dropped, site }, id) {
	if (!items[id].heavy || !position) return [];
	const away = (i) => Math.hypot(dropped[i].x - position.x, dropped[i].z - position.z);
	return dropped.flatMap((one, i) => one.itemId === id && one.site === site && away(i) < HANDS.reach ? [i] : []).sort((a, b) => away(a) - away(b));
}
/** Ile sztuk gracz może zużyć: przy sobie, w pojemnikach obok, a ciężkie w rękach i na ziemi. */
var countOwned = (state, id) => (items[id].heavy ? heavyNearby(state, id).length + (state.carrying === id ? 1 : 0) : 0) + containersNearby(state).reduce((sum, box) => sum + countIn(box.items, id), countItem(state, id));
/** Dodaje przedmiot. Zwraca false i nic nie zmienia, gdy całość się nie zmieści. */
function addItem({ state }, id, quantity) {
	if (bagRoom(state, id) < quantity) return false;
	put(state.inventory, id, quantity);
	return true;
}
/** Oddaje rzeczy graczowi, a czego nie uniesie, to do pojemników obok. Zwraca, ile się zmieściło. */
function stow({ state }, id, quantity) {
	let left = quantity;
	const fill = (list, room) => {
		const part = Math.min(left, room);
		if (part > 0) {
			put(list, id, part);
			left -= part;
		}
	};
	fill(state.inventory, bagRoom(state, id));
	for (const box of containersNearby(state)) fill(box.items, roomInBox(box, id));
	return quantity - left;
}
/** Zabiera przedmioty, które gracz ma przy sobie. Zwraca false i nic nie zmienia, gdy jest ich za mało. */
function removeItem({ state }, id, quantity) {
	if (countItem(state, id) < quantity) return false;
	takeFrom(state.inventory, id, quantity);
	return true;
}
/** Zużywa najbardziej zniszczone narzędzie tego rodzaju, najpierw to przy graczu. Zwraca false, gdy żadnego nie ma w zasięgu. */
function useTool(turn, id, points) {
	const { state, events } = turn;
	if (id === "knife" && countOwned(state, "knife") === 0 && spend(turn, "shellBlade", 1)) return events.push({
		type: "toolBroke",
		itemId: "shellBlade"
	}), true;
	const list = [state.inventory, ...containersNearby(state).map((box) => box.items)].find((one) => countIn(one, id) > 0);
	if (!list) return false;
	const slot = list.filter((one) => one.id === id).reduce((a, b) => (b.wear ?? 0) > (a.wear ?? 0) ? b : a), before = slot.wear ?? 0;
	if (points <= 0) return true;
	slot.wear = before + points;
	if (slot.wear >= 100) {
		list.splice(list.indexOf(slot), 1);
		events.push({
			type: "toolBroke",
			itemId: id
		});
	} else if (before < WORN && slot.wear >= WORN) events.push({
		type: "toolWorn",
		itemId: id
	});
	return true;
}
/** Zużywa materiały: najpierw te przy sobie, potem z pojemników obok. */
function spend({ state }, id, quantity) {
	if (countOwned(state, id) < quantity) return false;
	if (items[id].heavy) {
		const inHands = state.carrying === id && quantity > 0 ? 1 : 0, used = new Set(heavyNearby(state, id).slice(0, quantity - inHands));
		if (inHands) state.carrying = null;
		state.dropped = state.dropped.filter((_, i) => !used.has(i));
		return true;
	}
	let left = quantity - takeFrom(state.inventory, id, quantity);
	for (const box of containersNearby(state)) left -= takeFrom(box.items, id, left);
	return true;
}
// src/game/hearth.ts
/** Czym się pali, od najdrobniejszego. */
var logs = Object.keys(HEARTH.logs);
var isLog = (id) => Object.hasOwn(HEARTH.logs, id);
var pace = (id) => HEARTH.spends[id] ?? 1;
/** Ile drewna leży w ognisku. Budowla bez tej liczby jest pełna. */
var fuelIn = ({ fuel }) => fuel ?? HEARTH.holds;
/** Na ile minut gry starczy drewna. */
var burnsFor = (one) => fuelIn(one) / pace(one.id);
/** Czy zmieści się jeszcze taki kawałek. Ostatni może trochę wystawać. */
var fits = (one, log) => HEARTH.holds - fuelIn(one) >= HEARTH.logs[log] / 2;
var lay = (one, log) => {
	one.fuel = Math.min(HEARTH.holds, fuelIn(one) + HEARTH.logs[log]);
};
/** Wypala drewno we wszystkich ogniskach. */
function burnHearths(turn, minutes) {
	for (const one of turn.state.buildings) {
		if (!isHearth(one.id) || !burns(one)) continue;
		const before = burnsFor(one), after = before - minutes, near = isNear(turn.state, one);
		one.fuel = Math.max(0, after * pace(one.id));
		if (after <= 0) {
			one.fuel = 0;
			one.cold = true;
			turn.events.push({
				type: "fireOut",
				near
			});
		} else if (before > HEARTH.low && after <= HEARTH.low) turn.events.push({
			type: "fireLow",
			near
		});
	}
}
// src/together/protocol.ts
var ROOM = {
	players: 2,
	/** Tyle razy na sekundę telefon podaje swoje miejsce, a serwer odsyła miejsca wszystkich. */
	rate: 10,
	/** Znaki w kodzie wyspy, bez podobnych do siebie (0 i O, 1 i I). */
	letters: "ABCDEFGHJKLMNPRSTUWXYZ23456789",
	code: 5,
	/** Tyle sekund gry w ciągu dwóch ostatnich dni trzeba, żeby wyspa liczyła gracza. Samo zajrzenie po owoce nic nie daje. */
	counts: 300
};
/** To, co każdy ma swoje. Reszta stanu gry jest wspólna dla całej wyspy. */
var OWN = [
	"status",
	"zone",
	"site",
	"sailing",
	"dive",
	"air",
	"light",
	"charge",
	"hand",
	"worn",
	"swimming",
	"tunnel",
	"bitten",
	"position",
	"health",
	"hunger",
	"thirst",
	"stamina",
	"inventory",
	"shotWear",
	"carrying",
	"journal",
	"heart",
	"look",
	"ailments",
	"hearty",
	"heirs",
	"stats"
];
var own = new Set(OWN);
var isOwn = (key) => own.has(key);
var isNumber = (value, most) => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= most;
var isIndex = (value) => isNumber(value, 1e9) && Number.isInteger(value) && value >= 0;
var isKeyOf = (list, value) => typeof value === "string" && Object.hasOwn(list, value);
/** Czyta wiadomość od gracza. Wszystko, co nie jest dokładnie takie, jak trzeba, odrzuca. */
function readWish(text) {
	let raw;
	try {
		raw = JSON.parse(text);
	} catch {
		return null;
	}
	if (typeof raw !== "object" || raw === null) return null;
	const { t, x, z, id, index, recipe, turn, log, item, amount, code, look, key } = raw;
	switch (t) {
		case "join": return isLook(look) && (code === null || typeof code === "string" && code.length <= 12) && (key === null || typeof key === "string" && key.length <= 64) ? {
			t,
			code,
			look,
			key
		} : null;
		case "at": return isNumber(x, 1e5) && isNumber(z, 1e5) ? {
			t,
			x,
			z
		} : null;
		case "gather": return isIndex(id) ? {
			t,
			id
		} : null;
		case "craft": return isKeyOf(recipes, recipe) && isNumber(turn, 100) ? {
			t,
			recipe,
			turn
		} : null;
		case "light":
		case "pick": return isIndex(index) ? {
			t,
			index
		} : null;
		case "feed": return isIndex(index) && isKeyOf(items, log) && isLog(log) ? {
			t,
			index,
			log
		} : null;
		case "drop": return isKeyOf(items, item) && isIndex(amount) && amount > 0 && amount < 1e3 ? {
			t,
			item,
			amount
		} : null;
		case "eat":
		case "hold": return isKeyOf(items, item) ? {
			t,
			item
		} : null;
		case "stop": return { t };
		default: return null;
	}
}
/** Kod wpisany z telefonu: bez spacji i małych liter. */
var tidyCode = (text) => text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, ROOM.code);
// src/game/data/weather.ts
var weathers = {
	sunny: {
		name: "Słonecznie",
		icon: "☀️",
		chance: 62,
		thirstMod: 1.2,
		thirstBonus: 0,
		moveDamage: 0,
		nightDamageWithoutShelter: 0
	},
	cloudy: {
		name: "Pochmurno",
		icon: "☁️",
		chance: 26,
		thirstMod: 1,
		thirstBonus: 0,
		moveDamage: 0,
		nightDamageWithoutShelter: 0
	},
	rain: {
		name: "Deszcz",
		icon: "🌧️",
		chance: 12,
		thirstMod: .5,
		thirstBonus: 15,
		moveDamage: 0,
		nightDamageWithoutShelter: 0
	},
	storm: {
		name: "Burza",
		icon: "⛈️",
		chance: 0,
		thirstMod: .3,
		thirstBonus: 0,
		moveDamage: 5,
		nightDamageWithoutShelter: 10
	}
};
// src/game/data/carcasses.ts
var carcasses = {
	boarCarcass: {
		kind: "wildBoar",
		gives: [
			{
				id: "meat",
				count: 2
			},
			{
				id: "rawHide",
				count: 1
			},
			{
				id: "sinew",
				count: 1
			},
			{
				id: "bone",
				count: 2
			}
		],
		bones: 2
	},
	jaguarCarcass: {
		kind: "jaguar",
		gives: [
			{
				id: "meat",
				count: 1
			},
			{
				id: "rawHide",
				count: 2
			},
			{
				id: "sinew",
				count: 2
			},
			{
				id: "bone",
				count: 2
			}
		],
		bones: 2
	},
	crocodileCarcass: {
		kind: "crocodile",
		gives: [
			{
				id: "meat",
				count: 2
			},
			{
				id: "rawHide",
				count: 2
			},
			{
				id: "sinew",
				count: 1
			},
			{
				id: "bone",
				count: 3
			}
		],
		bones: 3
	},
	monitorCarcass: {
		kind: "monitor",
		gives: [
			{
				id: "meat",
				count: 1
			},
			{
				id: "rawHide",
				count: 1
			},
			{
				id: "sinew",
				count: 1
			},
			{
				id: "bone",
				count: 1
			}
		],
		bones: 1
	}
};
Object.keys(carcasses);
var isCarcass = (id) => Object.hasOwn(carcasses, id);
var HIDES = {
	/** Wysiłek i stępienie noża przy oprawianiu. */
	dress: 45,
	wear: 3,
	/** Praca przy stojaku. */
	work: 14,
	/** Tyle skór mieści stojak i tyle suchych świtów schną. W deszczowy dzień nie schną wcale. */
	rack: 4,
	days: 2
};
// src/game/rot.ts
/** Surowa skóra wytrzymuje dwa świty: po pierwszym zaczyna gnić, po drugim jest do wyrzucenia. */
function ageHides({ state, events }) {
	let going = 0, gone = 0;
	for (const list of [
		state.inventory,
		...state.stores.map((store) => store.items),
		...state.boats.map((boat) => boat.cargo)
	]) {
		gone += takeFrom(list, "oldHide", countIn(list, "oldHide"));
		const fresh = takeFrom(list, "rawHide", countIn(list, "rawHide"));
		if (fresh) put(list, "oldHide", fresh);
		going += fresh;
	}
	state.dropped = state.dropped.flatMap((one) => one.itemId === "oldHide" ? [] : [one.itemId === "rawHide" ? {
		...one,
		itemId: "oldHide"
	} : one]);
	if (going || gone) events.push({
		type: "hidesRot",
		going,
		gone
	});
}
/** Tusza nie doczeka rana: zostają z niej kości. */
function rotCarcasses({ state, events }) {
	const { carrying } = state;
	if (carrying && isCarcass(carrying)) {
		const bones = Math.min(carcasses[carrying].bones, bagRoom(state, "bone"));
		state.carrying = null;
		if (bones) put(state.inventory, "bone", bones);
		events.push({
			type: "foodSpoiled",
			itemId: carrying,
			quantity: 1
		});
	}
	if (state.dropped.some(({ itemId }) => isCarcass(itemId))) state.dropped = state.dropped.map((one) => isCarcass(one.itemId) ? {
		itemId: "bone",
		site: one.site,
		x: one.x,
		y: one.y,
		z: one.z,
		quantity: carcasses[one.itemId].bones
	} : one);
}
/** Skóry na stojakach schną tylko w suchy dzień. */
function dryHides(buildings, rainy) {
	if (!rainy) {
		for (const { hides } of buildings) if (hides) hides.dried = Math.min(HIDES.days, hides.dried + 1);
	}
}
// src/game/data/animals.ts
var animals = {
	boar: {
		name: "Dzik",
		icon: "🐗",
		chance: 45,
		minDamage: 12,
		maxDamage: 22
	},
	panther: {
		name: "Pantera",
		icon: "🐆",
		chance: 70,
		minDamage: 20,
		maxDamage: 35
	}
};
/** Kto grasuje nocą w danym miejscu. */
var nightAnimals = {
	beach: "boar",
	savanna: "boar",
	hills: "boar",
	swamp: "boar",
	jungle: "panther",
	mountains: "panther",
	volcano: "panther",
	glowwood: "panther"
};
/** Mnożniki ochrony. Ognisko razem ze schronieniem chroni całkowicie. */
var PROTECTION = {
	campfireChance: .35,
	shelterChance: .6,
	/** Przez ściany z liści coś czasem się przedrze. */
	palmHouseChance: .12,
	/** Pochodnia albo latarka w ręce czuwającego gracza. */
	lightChance: .4,
	/** Kto nocą chodzi, ten zwraca na siebie uwagę częściej niż śpiący. */
	awakeFactor: 1.5,
	/** Przez ściany szałasu zwierzę rani słabiej. */
	shelterDamage: .5
};
// src/game/data/zones.ts
/** Wyspy archipelagu. Każda ma coś, czego brakuje na innych. */
var islands = [
	{
		name: "Wyspa Rozbitków",
		about: "Największa. Są tu jaskinie i materiały na pierwszą tratwę."
	},
	{
		name: "Wyspa Mahoniowa",
		about: "Stary las z twardym drewnem na mocną tratwę."
	},
	{
		name: "Wyspa Jaguara",
		about: "Dżungla ze świątyniami, otoczona rafami."
	},
	{
		name: "Wyspa Fortów",
		about: "Hiszpańskie twierdze z płótnem na żagle."
	},
	{
		name: "Wyspa Bunkrów",
		about: "Daleka i zaminowana. Wojskowe zapasy i latarka."
	},
	{
		name: "Wyspa Żółwia",
		about: "Mała, ale pełna kokosów i ryb."
	},
	{
		name: "Wyspa Ognia",
		about: "Wulkan z obsydianem, góry z rudą i las świecących grzybów."
	},
	{
		name: "Wyspa Pereł",
		about: "Ciepła laguna i namorzyny. Wokół są małże z perłami i wrak łodzi poławiaczy."
	},
	{
		name: "Wyspa Mgieł",
		about: "Wzgórza i góry daleko od domu. Dużo zwierzyny, gliny i rudy."
	}
];
/** Wszystkie wyspy leżą na jednej siatce heksów. Położenie wysp to dawny, stały układ: nowa gra przesuwa całe wyspy (`layout.ts`). Mapa rośnie przez dopisanie heksu. Bok, za którym nic nie ma, to morze. */
var zones = [
	{
		name: "Plaża Rozbitków",
		biome: "beach",
		island: 0,
		q: -1,
		r: 0
	},
	{
		name: "Centrum Wyspy",
		biome: "jungle",
		island: 0,
		q: 0,
		r: 0
	},
	{
		name: "Zatoka Mew",
		biome: "beach",
		island: 0,
		statues: "tiki",
		q: 0,
		r: -1
	},
	{
		name: "Wschodnia Sawanna",
		biome: "savanna",
		island: 0,
		q: 1,
		r: -1
	},
	{
		name: "Zielone Wzgórza",
		biome: "hills",
		island: 0,
		statues: "tiki",
		q: 1,
		r: 0
	},
	{
		name: "Plaża Południowa",
		biome: "beach",
		island: 0,
		q: 0,
		r: 1
	},
	{
		name: "Zachodnie Bagna",
		biome: "swamp",
		island: 0,
		oil: true,
		q: -1,
		r: 1
	},
	{
		name: "Mahoniowy Las",
		biome: "jungle",
		island: 1,
		rich: "hardwood",
		statues: "tiki",
		q: 3,
		r: -1
	},
	{
		name: "Zatoka Cieśli",
		biome: "beach",
		island: 1,
		q: 4,
		r: -1
	},
	{
		name: "Stary Bór",
		biome: "jungle",
		island: 1,
		rich: "hardwood",
		q: 3,
		r: 0
	},
	{
		name: "Kamienne Schody",
		biome: "jungle",
		island: 2,
		statues: "tiki",
		q: -3,
		r: -1
	},
	{
		name: "Gaj Węża",
		biome: "jungle",
		island: 2,
		q: -3,
		r: 0
	},
	{
		name: "Port San Rafael",
		biome: "beach",
		island: 3,
		spring: true,
		q: -2,
		r: 3
	},
	{
		name: "Przylądek Santa Cruz",
		biome: "savanna",
		island: 3,
		oil: true,
		statues: "tiki",
		q: -1,
		r: 3
	},
	{
		name: "Betonowy Brzeg",
		biome: "beach",
		island: 4,
		statues: "tiki",
		q: 4,
		r: -5
	},
	{
		name: "Las Min",
		biome: "jungle",
		island: 4,
		q: 4,
		r: -4
	},
	{
		name: "Żółwia Plaża",
		biome: "beach",
		island: 5,
		rich: "food",
		spring: true,
		statues: "moai",
		q: 1,
		r: 2
	},
	{
		name: "Wulkan Popielny",
		biome: "volcano",
		island: 6,
		q: 0,
		r: -4
	},
	{
		name: "Szare Szczyty",
		biome: "mountains",
		island: 6,
		oil: true,
		statues: "tiki",
		q: 1,
		r: -4
	},
	{
		name: "Świecący Las",
		biome: "glowwood",
		island: 6,
		q: 0,
		r: -3
	},
	{
		name: "Perłowa Laguna",
		biome: "beach",
		island: 7,
		spring: true,
		statues: "tiki",
		q: 3,
		r: 2
	},
	{
		name: "Namorzyny",
		biome: "swamp",
		island: 7,
		q: 2,
		r: 3
	},
	{
		name: "Mgliste Wzgórza",
		biome: "hills",
		island: 8,
		statues: "tiki",
		q: -2,
		r: -3
	},
	{
		name: "Skalny Grzbiet",
		biome: "mountains",
		island: 8,
		q: -3,
		r: -3
	}
];
/** `lush`: rośnie tu to, co w dżungli, i tyle samo jest jedzenia. Inaczej jak na plaży. */
var biomes = {
	beach: {
		name: "plaża",
		freshWater: false,
		lush: false
	},
	jungle: {
		name: "dżungla",
		freshWater: true,
		lush: true
	},
	swamp: {
		name: "bagna",
		freshWater: true,
		lush: true
	},
	savanna: {
		name: "sawanna",
		freshWater: false,
		lush: false
	},
	hills: {
		name: "wzgórza",
		freshWater: true,
		lush: true
	},
	mountains: {
		name: "góry",
		freshWater: true,
		lush: true
	},
	volcano: {
		name: "wulkan",
		freshWater: false,
		lush: true
	},
	glowwood: {
		name: "świecący las",
		freshWater: true,
		lush: true
	}
};
/** Boki heksu po kolei, zgodnie z ruchem wskazówek zegara od wschodu. */
var sides = [
	"wschód",
	"południowy wschód",
	"południowy zachód",
	"zachód",
	"północny zachód",
	"północny wschód"
];
var steps = [
	[1, 0],
	[0, 1],
	[-1, 1],
	[-1, 0],
	[0, -1],
	[1, -1]
];
function zoneAt(id) {
	const zone = zones[id];
	if (!zone) throw new Error(`Nie ma heksu ${id}`);
	return zone;
}
/** Heks za podanym bokiem albo null, gdy jest tam morze. */
function neighborOf(id, side) {
	const { q, r } = zoneAt(id), [dq, dr] = steps[side];
	const found = zones.findIndex((zone) => zone.q === q + dq && zone.r === r + dr);
	return found === -1 ? null : found;
}
/** Czy na heksie jest jeziorko ze słodką wodą. */
var hasFreshWater = (id) => biomes[zoneAt(id).biome].freshWater || zoneAt(id).spring === true;
/** Czy heks ma brzeg, przy którym da się budować tratwę i przybić. */
var isCoastal = (id) => sides.some((_, side) => neighborOf(id, side) === null);
var centers = zones.map(() => ({
	x: 0,
	z: 0
}));
/** Środek i promień morza oraz środki wysp w obecnym układzie. */
var archipelago = {
	center: {
		x: 0,
		z: 0
	},
	radius: 0,
	islands: islands.map(() => ({
		x: 0,
		z: 0
	}))
};
/** Ustawia układ wysp, zanim powstanie świat. `null` to dawny, stały układ. */
function placeIslands(shifts) {
	const middle = (list) => ({
		x: list.reduce((sum, o) => sum + o.x, 0) / list.length,
		z: list.reduce((sum, o) => sum + o.z, 0) / list.length
	});
	zones.forEach((zone, id) => {
		const { q, r } = shifts?.[zone.island] ?? {
			q: 0,
			r: 0
		};
		centers[id].x = (zone.q + q + (zone.r + r) / 2) * 600;
		centers[id].z = (zone.r + r) * Math.sqrt(3) / 2 * 600;
	});
	archipelago.islands.forEach((spot, island) => Object.assign(spot, middle(centers.filter((_, id) => zones[id].island === island))));
	const { center } = Object.assign(archipelago, { center: Object.assign(archipelago.center, middle(centers)) });
	archipelago.radius = Math.max(...centers.map((o) => Math.hypot(o.x - center.x, o.z - center.z))) + 800;
}
placeIslands(null);
/** Środek heksu na mapie świata. Oś x to wschód, oś z to południe. */
function zoneCenter(id) {
	zoneAt(id);
	return { ...centers[id] };
}
/** Ten sam środek jako obiekt, który nadąża za układem wysp. */
var liveCenter = (id) => centers[id];
/** Heks, którego środek jest najbliżej. Na lądzie to zawsze ten, na którym stoi gracz. */
function zoneUnder({ x, z }) {
	let best = 0, distance = 1e400;
	centers.forEach((o, id) => {
		const d = (o.x - x) ** 2 + (o.z - z) ** 2;
		if (d < distance) {
			distance = d;
			best = id;
		}
	});
	return best;
}
// src/game/data/captives.ts
/**
* Jeńcy, których osada odbiła ludziom z długich łodzi albo złapała na swojej ziemi. Numery są w zapisie, więc nowych dopisuj na końcu.
* Na początku w zagrodzie jest dwoje, a następni trafiają do niej z czasem.
* Uciekinierów gonią kanibale (`raid.ts`). Kogo gracz uratuje, ten sam zostaje w bazie.
*/
var captives = [
	{
		name: "Tomasz",
		kind: "villager",
		skill: "wood",
		price: 30,
		plea: "Ścinałem drzewa po złej stronie strumienia. Dla nich to był święty gaj, a ja nie wiedziałem.",
		thanks: "Jestem wolny? Nie zapomnę ci tego. Daj mi siekierę, dach i miskę, a drewna ci nie zabraknie."
	},
	{
		name: "Marianna",
		kind: "villagerWoman",
		skill: "garden",
		price: 35,
		plea: "Moja wioska spłonęła, kiedy przypłynęły długie łodzie. Tu przynajmniej karmią, ale nie wypuszczą mnie bez okupu.",
		thanks: "Bogu dzięki! Mam rękę do roślin. Jeśli masz grządki, chętnie przy nich zostanę."
	},
	{
		name: "Florian",
		kind: "villager",
		skill: "traps",
		price: 40,
		plea: "Podkradałem homary z ich klatek. Wstyd mi, ale głód był większy.",
		thanks: "Od dziś łowię uczciwie. Pokaż mi swoje pułapki, a żadna nie będzie stała pusta."
	},
	{
		name: "Urszula",
		kind: "villagerWoman",
		skill: "cook",
		price: 45,
		plea: "Gotowałam na długiej łodzi, bo mnie zmusili. Osada zatopiła łódź, a mnie wzięła za jedną z nich.",
		thanks: "Wreszcie ktoś mnie wysłuchał. Daj mi garnek i ogień, a zobaczysz, co potrafię."
	},
	{
		name: "Walenty",
		kind: "villager",
		skill: "craft",
		price: 55,
		plea: "Naprawiałem im łodzie. Teraz nie wiedzą, czy mnie trzymać, czy wypuścić.",
		thanks: "Dobra robota za dobrą strawę, to uczciwa umowa. Przy warsztacie nie będę się nudzić."
	},
	{
		name: "Jadwiga",
		kind: "villagerWoman",
		skill: "traps",
		price: 0,
		plea: "Ratunku! Gonią mnie!",
		thanks: "Biegłam, aż zobaczyłam twój dym. Znam się na sidłach i sieciach, a teraz znam też drogę do ciebie."
	},
	{
		name: "Kacper",
		kind: "villager",
		skill: "wood",
		price: 0,
		plea: "Pomocy! Oni tu płyną!",
		thanks: "Przewiozłem się na kłodzie przez całą cieśninę. Drewno mnie lubi, więc oddam ci to siekierą."
	},
	{
		name: "Zofia",
		kind: "villagerWoman",
		skill: "craft",
		price: 0,
		plea: "Schowaj mnie, błagam!",
		thanks: "Plotłam liny na ich łodzie. Ta, którą uciekłam, ma teraz dziurę w dnie."
	},
	{
		name: "Bartłomiej",
		kind: "villager",
		skill: "garden",
		price: 0,
		plea: "Otwórz bramę! Szybko!",
		thanks: "Myślałem, że skończę w garnku. Wolę pilnować, co rośnie w twoim ogrodzie."
	}
];
/** Numery uciekinierów. */
var runaways = captives.flatMap(({ price }, who) => price ? [] : [who]);
// src/game/data/crew.ts
/** Zasady wspólnoty: co jest potrzebne ludziom i jak pracują. */
var CREW = {
	/** Tak daleko od spichlerza sięga baza i tak daleko są pułapki, do których ktoś chodzi. */
	reach: 32,
	traps: 45,
	/** Tak blisko schronienia stoi łóżko, które ono osłania. */
	bedside: 3.6,
	/** Tyle sytości ze spichlerza zjada jedna osoba na dobę. */
	eats: 50,
	/** Po tylu złych dniach z rzędu ktoś odchodzi. */
	patience: 3,
	/** O tych godzinach praca przynosi efekt. */
	hours: [
		8,
		10,
		12,
		14,
		16
	],
	/** Tyle rzeczy robi ktoś naraz, a tyle ten, kto się na tym zna. */
	pace: {
		garden: [1, 2],
		traps: [1, 2],
		wood: [1, 2],
		cook: [2, 3],
		craft: [2, 3],
		fire: [1, 1]
	},
	/** Tyle grządek podlewa się za jednym razem. */
	waters: 4,
	/** Tylu sadzonek kucharz nie rusza, a tylu sztuk wystarczy z warsztatu. */
	seeds: 2,
	enough: 40
};
/** Co kucharz robi ze świeżych rzeczy, od najlepszego. */
var dishes = [
	"roast",
	"smokedMeat",
	"smokedFish",
	"skewers",
	"roastMeat",
	"cookedFish",
	"cookedLobster",
	"driedFruit",
	"bakedPotato",
	"roastedCorn"
];
// src/game/data/crops.ts
/** Uprawy: numer rzeczy, którą się sadzi, jest też numerem plonu. */
var crops = {
	sweetPotato: {
		name: "Bataty",
		days: 5,
		yields: 4
	},
	corn: {
		name: "Kukurydza",
		days: 4,
		yields: 4
	},
	pineapple: {
		name: "Ananasy",
		days: 7,
		yields: 4
	},
	agave: {
		name: "Agawa",
		days: 6,
		yields: 5
	}
};
var isCrop = (id) => Object.hasOwn(crops, id);
/** Wzrost na dobę: na podlanej ziemi, na suchej i premia za kompost. */
var GROWTH = {
	wet: 1,
	dry: .4,
	compost: .5
};
/** Studnia: ile porcji mieści, ile ma na początku i ile przybywa o świcie w suchy i deszczowy dzień. */
var WELL = {
	holds: 12,
	start: 4,
	dry: 3,
	rain: 6,
	/** Tyle metrów od morza woda nie jest słona. */ inland: 35
};
// src/game/data/traps.ts
var preys = {
	capybara: {
		name: "Kapibara",
		icon: "🐹",
		gives: [{
			id: "meat",
			min: 1,
			max: 2
		}]
	},
	monitor: {
		name: "Waran",
		icon: "🦎",
		gives: [
			{
				id: "meat",
				min: 1,
				max: 1
			},
			{
				id: "rawHide",
				min: 1,
				max: 1
			},
			{
				id: "bone",
				min: 1,
				max: 2
			},
			{
				id: "sinew",
				min: 1,
				max: 1
			}
		]
	},
	monkey: {
		name: "Małpa",
		icon: "🐒",
		gives: [{
			id: "meat",
			min: 1,
			max: 1
		}]
	},
	wildBoar: {
		name: "Dzik",
		icon: "🐗",
		gives: [
			{
				id: "meat",
				min: 2,
				max: 4
			},
			{
				id: "rawHide",
				min: 1,
				max: 2
			},
			{
				id: "bone",
				min: 1,
				max: 2
			},
			{
				id: "sinew",
				min: 1,
				max: 1
			}
		]
	},
	crocodile: {
		name: "Krokodyl",
		icon: "🐊",
		gives: [
			{
				id: "meat",
				min: 2,
				max: 3
			},
			{
				id: "rawHide",
				min: 2,
				max: 3
			},
			{
				id: "bone",
				min: 1,
				max: 2
			},
			{
				id: "sinew",
				min: 1,
				max: 2
			}
		]
	},
	jaguar: {
		name: "Jaguar",
		icon: "🐆",
		gives: [
			{
				id: "meat",
				min: 2,
				max: 3
			},
			{
				id: "rawHide",
				min: 2,
				max: 2
			},
			{
				id: "bone",
				min: 1,
				max: 2
			},
			{
				id: "sinew",
				min: 1,
				max: 2
			}
		]
	},
	lobster: {
		name: "Homary",
		icon: "🦞",
		gives: [{
			id: "lobster",
			min: 1,
			max: 2
		}]
	},
	shoal: {
		name: "Ryby",
		icon: "🐟",
		gives: [{
			id: "fish",
			min: 1,
			max: 3
		}]
	}
};
var everywhere = (list) => ({
	beach: list,
	jungle: list,
	swamp: list,
	savanna: list,
	hills: list,
	mountains: list,
	volcano: list,
	glowwood: list
});
var fruit = [
	"berries",
	"banana",
	"mango",
	"pineapple",
	"sweetPotato",
	"corn"
];
var traps = {
	snare: {
		uses: 3,
		chance: 25,
		baited: 50,
		baits: fruit,
		mend: {
			twine: 1,
			stick: 1
		},
		preys: {
			beach: ["monitor"],
			jungle: ["capybara", "monkey"],
			swamp: ["capybara", "monitor"],
			savanna: ["capybara", "monitor"],
			hills: ["capybara"],
			mountains: ["monitor"],
			volcano: ["monitor"],
			glowwood: ["monkey"]
		}
	},
	pit: {
		uses: 4,
		chance: 15,
		baited: 35,
		baits: [
			"meat",
			"fish",
			...fruit
		],
		mend: {
			stick: 4,
			leaf: 4
		},
		preys: {
			beach: ["monitor"],
			jungle: [
				"wildBoar",
				"wildBoar",
				"capybara"
			],
			swamp: ["crocodile", "capybara"],
			savanna: ["wildBoar", "capybara"],
			hills: ["wildBoar", "capybara"],
			mountains: ["jaguar", "monitor"],
			volcano: ["monitor"],
			glowwood: ["monkey"]
		}
	},
	cage: {
		sea: true,
		uses: 6,
		chance: 20,
		baited: 55,
		baits: ["fish", "meat"],
		mend: {
			bamboo: 1,
			twine: 1
		},
		preys: everywhere(["lobster"])
	},
	net: {
		sea: true,
		uses: 6,
		chance: 35,
		baited: 35,
		baits: [],
		mend: { twine: 2 },
		preys: everywhere(["shoal"])
	}
};
Object.keys(traps);
var isTrap = (id) => Object.hasOwn(traps, id);
var TRAPPING = {
	/** Po tylu dniach zdobycz przepada: zjada ją drapieżnik albo ucieka. */
	keeps: 2,
	/** Każda następna taka sama pułapka na heksie łapie o tyle słabiej. */
	crowd: .35,
	/** Pułapka morska stoi w wodzie o głębokości z tego przedziału, w metrach. */
	depth: [.4, 1.3],
	work: 12
};
// src/game/growth.ts
var isRipe = (crop) => crop.grown >= crops[crop.kind].days;
/** Świt w ogrodzie: rośliny rosną, studnia się napełnia, a deszcz sam podlewa. */
function growGarden(buildings, rainy) {
	for (const one of buildings) {
		if (one.id === "well") one.water = Math.min(WELL.holds, (one.water ?? 0) + (rainy ? WELL.rain : WELL.dry));
		if (!one.crop) continue;
		const { crop } = one;
		crop.grown = Math.min(crops[crop.kind].days, crop.grown + (crop.watered ? GROWTH.wet : GROWTH.dry) + (crop.compost ? GROWTH.compost : 0));
		crop.watered = rainy;
	}
}
// src/game/data/milestones.ts
/**
* Kroki milowe w kolejności, w której zwykle się je robi. Czego tu nie ma, to gracz umie od początku.
* Krok to zawsze zrobione narzędzie albo postawiona budowla, nigdy samo znalezisko (decyzja właściciela).
*/
var milestones = {
	knife: {
		icon: "🔪",
		goal: "Zrób nóż.",
		made: ["knife"],
		unlocks: [
			"carveStick",
			"axe",
			"hammer",
			"weave",
			"basket",
			"snare",
			"fishingRod",
			"needle",
			"agaveFiber",
			"bandage",
			"poultice",
			"thread",
			"scrapedHide",
			"rack",
			"palmBasket",
			"sandals"
		]
	},
	fire: {
		icon: "🔥",
		goal: "Rozpal ognisko.",
		built: [
			"campfire",
			"fireRing",
			"spit",
			"tripod",
			"kitchen"
		],
		unlocks: [
			"fireRing",
			"spit",
			"skewers",
			"antidote",
			"cookedFish",
			"cookedLobster",
			"roastMeat",
			"bakedPotato",
			"roastedCorn",
			"charcoal",
			"resinTorch",
			"fireSteel",
			"tinder"
		]
	},
	axe: {
		icon: "🪓",
		goal: "Zrób siekierę.",
		made: ["axe"],
		unlocks: [
			"plank",
			"chopSticks",
			"shelter",
			"chest",
			"backpack",
			"bow",
			"arrow"
		]
	},
	hammer: {
		icon: "🔨",
		goal: "Zrób młotek.",
		made: ["hammer"],
		unlocks: [
			"splitLog",
			"spear",
			"obsidianBlade",
			"obsidianKnife",
			"obsidianAxe",
			"obsidianClub",
			"obsidianArrow"
		]
	},
	camp: {
		icon: "⛺",
		goal: "Postaw schronienie albo zacznij budować dom.",
		built: ["shelter"],
		house: true,
		unlocks: [
			"workshop",
			"cage",
			"loom",
			"collector",
			"dryer",
			"driedFruit",
			"barkArmor"
		]
	},
	workshop: {
		icon: "🛠️",
		goal: "Zbuduj warsztat.",
		built: ["workshop"],
		unlocks: [
			"trunkPlank",
			"pier",
			"shovel",
			"granary",
			"cot",
			"roller",
			"crank",
			"decorticator",
			"crankedFiber",
			"woodshed",
			"palisade",
			"gate",
			"spikes",
			"watchtower",
			"pit",
			"bucket",
			"woodBarrel",
			"pickaxe",
			"harpoon",
			"snorkel",
			"kiln",
			"bed",
			"oven",
			"sealant",
			"medkit"
		]
	},
	loom: {
		icon: "🧶",
		goal: "Zbuduj krosno.",
		built: ["loom"],
		unlocks: [
			"canvas",
			"net",
			"castNet",
			"tailor",
			"waterFilter",
			"map"
		]
	},
	needle: {
		icon: "🪡",
		goal: "Zrób igłę.",
		made: ["needle"],
		unlocks: [
			"bigSack",
			"hidePack",
			"hideBoots"
		]
	},
	tailor: {
		icon: "✂️",
		goal: "Zbuduj stół krawiecki.",
		built: ["tailor"],
		unlocks: [
			"sailcloth",
			"coat",
			"hideCap",
			"hideArmor",
			"hideJacket",
			"pocketVest"
		]
	},
	kiln: {
		icon: "🧱",
		goal: "Zbuduj piec.",
		built: ["kiln"],
		unlocks: [
			"brick",
			"pot",
			"boiledWater",
			"tripod",
			"well",
			"jar",
			"salt",
			"saltedFish",
			"saltedMeat",
			"cellar",
			"metal",
			"forge"
		]
	},
	tripod: {
		icon: "🫕",
		goal: "Postaw trójnóg z garnkiem.",
		built: ["tripod", "kitchen"],
		unlocks: [
			"salve",
			"stew",
			"compote",
			"soup",
			"fishSoup",
			"hunterStew",
			"kitchen"
		]
	},
	oven: {
		icon: "💨",
		goal: "Zbuduj kamienny piec.",
		built: ["oven"],
		unlocks: [
			"smokedFish",
			"smokedMeat",
			"cornBread",
			"roast"
		]
	},
	kitchen: {
		icon: "🍲",
		goal: "Zbuduj kuchnię.",
		built: ["kitchen"],
		unlocks: [
			"fruitSalad",
			"jam",
			"pickles",
			"pottedMeal"
		]
	},
	garden: {
		icon: "🌱",
		goal: "Załóż grządkę.",
		built: ["bed"],
		unlocks: ["composter", "compost"]
	},
	forge: {
		icon: "⚒️",
		goal: "Zbuduj kuźnię.",
		built: ["forge"],
		unlocks: [
			"pliers",
			"wrench",
			"compass",
			"canister",
			"metalBarrel",
			"bell",
			"nails",
			"wire",
			"sheet",
			"saw",
			"sawnPlank",
			"sledge",
			"girderSteel",
			"metalAxe",
			"metalPickaxe",
			"metalShovel",
			"metalSpear",
			"helmet",
			"plateArmor",
			"crossbow",
			"bolt",
			"speargun",
			"strongChest",
			"bunk",
			"engine",
			"electrics",
			"refinery"
		]
	},
	electrics: {
		icon: "🔌",
		goal: "Zbuduj stół elektryka.",
		built: ["electrics"],
		unlocks: [
			"cable",
			"solar",
			"lamp",
			"pump",
			"tower",
			"radio"
		]
	},
	refinery: {
		icon: "🛢️",
		goal: "Zbuduj rafinerię.",
		built: ["refinery"],
		unlocks: ["fuel"]
	}
};
var milestoneIds = Object.keys(milestones);
// src/game/milestones.ts
var teacher = new Map(milestoneIds.flatMap((id) => milestones[id].unlocks.map((recipe) => [recipe, id])));
var knows$1 = (state, id) => {
	const step = teacher.get(id);
	return !step || state.milestones.includes(step);
};
var isReached = ({ state, events }, id) => {
	const { made = [], built = [], house } = milestones[id];
	return events.some((event) => event.type === "itemCrafted" && made.includes(event.itemId)) || state.buildings.some((one) => !one.cold && built.includes(one.id)) || house === true && state.houses.some((one) => one.built.length > 0);
};
/** Dopisuje kroki, które gracz właśnie zrobił. Raz zrobiony zostaje na zawsze, nawet gdy narzędzie się zużyje. */
function reachMilestones(turn) {
	for (const id of milestoneIds) {
		if (turn.state.milestones.includes(id) || !isReached(turn, id)) continue;
		turn.state.milestones.push(id);
		turn.events.push({
			type: "milestoneReached",
			id
		});
	}
}
// src/game/trapping.ts
var isSet = (one) => isTrap(one.id) && one.trap !== void 0;
/** Szansa pułapki na najbliższe pół doby. Zepsuta i pełna nie łapie. */
function trapChance(state, one) {
	if (one.trap.left <= 0 || one.trap.prey) return 0;
	const same = state.buildings.filter(({ id, zone }) => id === one.id && zone === one.zone).length, { chance: bare, baited } = traps[one.id];
	return (one.trap.bait ? baited : bare) / (1 + TRAPPING.crowd * (same - 1));
}
/** Pół doby minęło: jedne pułapki coś złapały, a z innych zdobycz przepadła. */
function springTraps(turn, stormy = false) {
	const { state } = turn;
	for (const one of state.buildings) {
		if (!isSet(one)) continue;
		const { trap, id } = one;
		if (trap.prey && state.day - (trap.since ?? state.day) >= TRAPPING.keeps) {
			delete trap.prey;
			delete trap.since;
		}
		if (stormy && traps[id].sea) trap.left = Math.max(0, trap.left - 1);
		const odds = trapChance(state, one), list = traps[id].preys[zoneAt(one.zone).biome] ?? [];
		if (odds === 0 || list.length === 0 || !chance(turn, odds)) continue;
		trap.prey = list[randomInt(turn, 0, list.length - 1)];
		trap.since = state.day;
		trap.left--;
		delete trap.bait;
		if (state.site === null && isNear(state, one)) turn.events.push({
			type: "trapSprung",
			trap: id,
			prey: trap.prey
		});
	}
}
/** Wyjmuje zdobycz z pułapki i losuje, co z niej jest. */
function takePrey(turn, trap) {
	const { prey } = trap;
	delete trap.prey;
	delete trap.since;
	return prey ? preys[prey].gives.map(({ id, min, max }) => [id, randomInt(turn, min, max)]) : [];
}
// src/game/crew.ts
/** Spichlerz jest jeden i wyznacza środek bazy. */
var granaryOf = (state) => state.stores.find(({ kind }) => kind === "granary") ?? null;
var isAtBase = (state, p, reach = CREW.reach) => {
	const heart = granaryOf(state);
	return heart !== null && Math.hypot(heart.x - p.x, heart.z - p.z) <= reach;
};
var atBase = (state, reach) => state.buildings.filter((one) => isAtBase(state, one, reach));
/** Miejsca do spania: schronienia i pokoje na parterze, które mają podłogę i dach. */
function roofs(state) {
	return [...atBase(state).filter(({ id }) => id === "shelter").map(({ x, z }) => ({
		x,
		z
	})), ...state.houses.filter((house) => isAtBase(state, house.place)).flatMap((house) => house.plan.rooms[0].filter((cell) => house.built.includes(`floor0:${cell}`) && coverAt(house, 0, cell, state.houses)).map((cell) => fromPlan(house.place, cellCenter(cell))))];
}
/** Łóżka pod dachem: na parterze domu albo przy schronieniu, a każde schronienie osłania jedno. */
function bedsUnderRoof(state) {
	const free = atBase(state).filter(({ id }) => id === "shelter");
	return state.stores.filter((one) => {
		if (!isBed(one.kind) || (one.level ?? 0) !== 0 || !isAtBase(state, one)) return false;
		if (state.houses.some((house) => coverAt(house, 0, cellUnder(house.place, one), state.houses))) return true;
		const near = free.findIndex((roof) => Math.hypot(roof.x - one.x, roof.z - one.z) < CREW.bedside);
		if (near >= 0) free.splice(near, 1);
		return near >= 0;
	});
}
var bedOf = (state, who) => bedsUnderRoof(state).find(({ owner }) => owner === who) ?? null;
/** Łóżka, w których nikt nie śpi. Po kimś, kto odszedł, łóżko jest wolne. */
var freeBeds = (state) => bedsUnderRoof(state).filter(({ owner }) => !state.crew.some(({ who }) => who === owner));
/** Oddaje łóżko nowej osobie. Dotychczasowe zwalnia. */
function giveBed(state, who, bed) {
	if (!bed) return;
	for (const one of state.stores) if (one.owner === who) delete one.owner;
	bed.owner = who;
}
/** Kto już jest w bazie. Zaproszony przypływa o najbliższym świcie. */
var present = (state) => state.crew.filter(({ from }) => from <= state.day);
/** Sytość w jedzeniu, które da się zjeść od razu. */
var filling = (id) => id === "medkit" ? 0 : items[id].restores?.hunger ?? 0;
var foodIn = (list) => list.reduce((sum, { id, quantity }) => sum + filling(id) * quantity, 0);
/** Czego brakuje w bazie, żeby ktoś chciał w niej zamieszkać. */
function hiringProblem(state) {
	const heart = granaryOf(state);
	return !heart ? "needsGranary" : roofs(state).length <= state.crew.length ? "needsRoof" : !freeBeds(state).length ? "needsBed" : foodIn(heart.items) < CREW.eats * (state.crew.length + 1) ? "needsStock" : null;
}
/** Posiłek jednej osoby: najpierw to, co się zepsuje, potem to, czego najmniej szkoda. */
function eat(box) {
	if (foodIn(box.items) < CREW.eats) return false;
	for (let left = CREW.eats; left > 0;) {
		const next = box.items.filter(({ id }) => filling(id) > 0).sort((a, b) => Number(items[b.id].spoils ?? false) - Number(items[a.id].spoils ?? false) || filling(a.id) - filling(b.id))[0];
		left -= filling(next.id);
		takeFrom(box.items, next.id, 1);
	}
	return true;
}
/** Świt w bazie, zanim zepsuje się jedzenie: wszyscy jedzą, a komu czegoś brakuje, ten się skarży. */
function crewMorning(turn) {
	const { state } = turn, heart = granaryOf(state), places = roofs(state).length;
	let slept = 0;
	for (const one of present(state)) {
		const fed = heart !== null && eat(heart), roofed = ++slept <= places, rested = bedOf(state, one.who) !== null;
		delete one.idle;
		one.made = [];
		if (fed && roofed && rested) {
			one.sulk = 0;
			delete one.why;
			continue;
		}
		one.why = !fed ? "food" : !roofed ? "roof" : "bed";
		one.sulk = one.why === "bed" ? 1 : one.sulk + 1;
		if (one.sulk < CREW.patience) turn.events.push({
			type: "crewSulks",
			who: one.who,
			why: one.why,
			left: CREW.patience - one.sulk
		});
		else {
			state.crew = state.crew.filter((other) => other !== one);
			turn.events.push({
				type: "crewLeft",
				who: one.who
			});
		}
	}
}
/** Pojemniki, z których korzystają wszyscy: najpierw składzik na materiały, a spichlerz na jedzenie. */
var shared = (state, food) => {
	const heart = granaryOf(state), sheds = state.stores.filter((one) => one.kind === "woodshed" && isAtBase(state, one));
	return heart ? food ? [heart] : [...sheds, heart] : [];
};
var boxes = (state) => shared(state, false);
var inStock = (state, id) => boxes(state).reduce((sum, box) => sum + countIn(box.items, id), 0);
var isFood = (id) => items[id].category === "food" && !isMedicine(id) || isCrop(id) && id !== "agave";
/** Odkłada rzeczy na miejsce i zapisuje, co ktoś dziś zrobił. */
function store(state, one, id, quantity) {
	let left = quantity;
	for (const box of shared(state, isFood(id))) {
		const part = Math.min(left, roomIn(box.items, stores[box.kind].slots, id));
		if (part > 0) {
			put(box.items, id, part);
			left -= part;
		}
	}
	if (left < quantity) put(one.made, id, quantity - left);
	return quantity - left;
}
var hasRoom = (state, id) => shared(state, isFood(id)).some((box) => roomIn(box.items, stores[box.kind].slots, id) > 0);
var take$2 = (state, id, quantity) => {
	let left = quantity;
	for (const box of boxes(state)) left -= takeFrom(box.items, id, Math.min(left, countIn(box.items, id)));
};
/** Robi rzecz według receptury z tego, co jest we wspólnych pojemnikach. Narzędzia każdy ma swoje. */
function make$1(state, one, id) {
	const { requirements, or = [], station, count = 1, result } = recipes[id];
	if (result.kind !== "item") return "noMaterials";
	if (station && !standsIn(atBase(state), station)) return "noStation";
	const spare = (item) => inStock(state, item) - (isCrop(item) ? CREW.seeds : 0);
	const set = [requirements, ...or].map(needsList).find((needs) => needs.every(([item, wanted]) => spare(item) >= wanted));
	if (!set) return "noMaterials";
	if (!hasRoom(state, result.id)) return "full";
	for (const [item, wanted] of set) take$2(state, item, wanted);
	store(state, one, result.id, count);
	return null;
}
var tasks = {
	garden({ state }, one) {
		const beds = atBase(state).filter(({ id }) => id === "bed"), ripe = beds.find(({ crop }) => crop && isRipe(crop)), empty = beds.find(({ crop }) => !crop);
		if (!beds.length) return "noBeds";
		if (ripe) {
			const { kind } = ripe.crop;
			if (!hasRoom(state, kind)) return "full";
			store(state, one, kind, crops[kind].yields - 1);
			ripe.crop = {
				kind,
				grown: 0,
				watered: false
			};
			return null;
		}
		const dry = beds.filter(({ crop }) => crop && !crop.watered && !isRipe(crop)).slice(0, CREW.waters);
		if (dry.length) {
			for (const { crop } of dry) crop.watered = true;
			return null;
		}
		if (!empty) return null;
		const seed = Object.keys(crops).sort((a, b) => inStock(state, b) - inStock(state, a)).sort((a, b) => Number(a === "agave" || !inStock(state, a)) - Number(b === "agave" || !inStock(state, b)))[0];
		if (!inStock(state, seed)) return "noSeeds";
		take$2(state, seed, 1);
		empty.crop = {
			kind: seed,
			grown: 0,
			watered: true
		};
		return null;
	},
	traps(turn, one) {
		const { state } = turn, set = atBase(state, CREW.traps).filter(isSet), full = set.find(({ trap }) => trap.prey), broken = set.filter(({ trap }) => trap.left <= 0 && !trap.prey);
		if (!set.length) return "noTraps";
		if (full) {
			if (!hasRoom(state, "meat")) return "full";
			for (const [id, quantity] of takePrey(turn, full.trap)) store(state, one, id === "rawHide" ? "scrapedHide" : id, quantity);
			return null;
		}
		for (const trap of broken) {
			const needs = needsList(traps[trap.id].mend);
			if (needs.some(([id, wanted]) => inStock(state, id) < wanted)) continue;
			for (const [id, wanted] of needs) take$2(state, id, wanted);
			trap.trap.left = traps[trap.id].uses;
			return null;
		}
		for (const trap of set) {
			const bait = trap.trap.left > 0 && !trap.trap.bait ? traps[trap.id].baits.find((id) => items[id].spoils && inStock(state, id) > 0) : void 0;
			if (bait) {
				take$2(state, bait, 1);
				trap.trap.bait = true;
				return null;
			}
		}
		return broken.length ? "noMaterials" : null;
	},
	wood({ state }, one) {
		if (!state.stores.some((box) => box.kind === "woodshed" && isAtBase(state, box))) return "noWoodshed";
		if (!hasRoom(state, "wood")) return "full";
		store(state, one, "wood", 1);
		store(state, one, "branch", 1);
		return null;
	},
	cook({ state }, one) {
		if (!atBase(state).some(burns)) return "noFire";
		let why = "nothingToCook";
		for (const id of dishes) {
			const problem = knows$1(state, id) ? make$1(state, one, id) : "noMaterials";
			if (!problem) return null;
			if (problem === "full") why = problem;
		}
		return why;
	},
	/** Dokłada drewna do każdego ognia w bazie, a zgaszony rozpala na nowo. Bierze patyki, a kłody dopiero na końcu. */
	fire({ state, events }) {
		const hearths = atBase(state).filter(({ id }) => isHearth(id));
		let done = false;
		for (const one of hearths) {
			for (const log of logs) while (fits(one, log) && inStock(state, log) > 0) {
				take$2(state, log, 1);
				lay(one, log);
				done = true;
			}
			if (one.cold && fuelIn(one) > 0) {
				delete one.cold;
				done = true;
			}
		}
		if (done) events.push({ type: "fireTended" });
		return !hearths.length ? "noHearth" : hearths.some((one) => fuelIn(one) < HEARTH.start) ? "noFuel" : null;
	},
	craft({ state }, one) {
		if (!one.order) return "noOrder";
		const { result } = recipes[one.order];
		return result.kind === "item" && inStock(state, result.id) >= CREW.enough ? "enough" : make$1(state, one, one.order);
	}
};
/** Jedna pora pracy. Kto się skarży, ten nie pracuje. */
function work(turn) {
	if (!granaryOf(turn.state)) return;
	for (const one of present(turn.state)) {
		if (one.sulk > 0 || !one.job || one.job === "fire") continue;
		delete one.idle;
		const [usual, skilled] = CREW.pace[one.job];
		for (let i = 0; i < (captives[one.who].skill === one.job ? skilled : usual); i++) {
			const idle = tasks[one.job](turn, one);
			if (!idle) continue;
			if (i === 0) one.idle = idle;
			break;
		}
	}
}
/** Ognia ktoś pilnuje także w nocy. */
function tendFires(turn) {
	if (!granaryOf(turn.state)) return;
	for (const one of present(turn.state)) {
		if (one.job !== "fire" || one.sulk > 0) continue;
		const idle = tasks.fire(turn, one);
		if (idle) one.idle = idle;
		else delete one.idle;
	}
}
/** Mija czas od jednej do drugiej minuty tego samego dnia. */
function crewWorks(turn, from, to) {
	if (!turn.state.crew.length) return;
	const strikes = (hour) => from < hour * 60 && hour * 60 <= to;
	for (const hour of CREW.hours) if (strikes(hour)) work(turn);
	if (HEARTH.keeps.some(strikes)) tendFires(turn);
}
// src/game/tides.ts
/** Od tych numerów zaczynają się na każdym heksie rzeczy po ostatniej burzy, kokosy leżące pod palmami i te, które jeszcze wiszą. */
var FINDS = {
	fronds: 16e3,
	storm: 17e3,
	sprouts: 18e3,
	rocks: 19800,
	nuts: 19900,
	hung: 19950
};
/** Skały po jednej erupcji mają `each` kolejnych numerów, a erupcje na zmianę `turns` miejsc na liście. */
var ROCKS = {
	each: 10,
	turns: 10
};
/** Tyle numerów mają na zmianę, a nowa wyrasta do `late` dni później, niż mówi `regrowDays`. */
var SPROUTS = {
	ids: 1800,
	late: 3
};
/** Najwięcej kokosów z jednego heksu naraz. Każdy dojrzewa co `days` dni, spada między `falls` a dniem po nich, a brązowy jest na `ripe` dni przed spadnięciem. */
var NUTS = {
	most: 11,
	usual: 8,
	days: 7,
	falls: [5, 8],
	ripe: 2
};
/** Tyle miejsc na kokosy ma heks, gdy na wyspie jest więcej osób. */
var NUT_SLOTS = FINDS.hung - FINDS.nuts;
/** Dzień, w którym zawiązuje się kolejny kokos z tego miejsca na liście. */
var budding = (slot, turn) => 1 + (turn - 1) * NUTS.days - slot % NUTS.days;
/** Dzień, w którym spada. */
var nutFall = (slot, turn) => budding(slot, turn) + NUTS.falls[0] + (Math.imul(slot * 31 + turn * 17 + 7, 0x9e3779b1) >>> 9) % (NUTS.falls[1] - NUTS.falls[0] + 1);
/** Który to już kokos z tego miejsca na liście. Zero oznacza, że żaden jeszcze nie spadł. */
function nutTurn(day, slot) {
	let turn = Math.max(0, Math.floor((day - 1 + slot % NUTS.days) / NUTS.days) - 1);
	while (nutFall(slot, turn + 1) <= day) turn++;
	return turn;
}
/** Liście pod palmami: najwyżej `most` na heksie, a każdy zmienia miejsce co `days` dni, żeby codziennie spadał jakiś nowy. */
var FRONDS = {
	most: 380,
	share: .6,
	days: 4
};
var frondTurn = (day, slot) => Math.floor((day + slot) / FRONDS.days);
/** Jaki jest kokos, który wisi na palmie i spadnie jako następny. Null, gdy jeszcze go nie ma. */
function nutState(day, slot) {
	const next = nutTurn(day, slot) + 1;
	return day < budding(slot, next) ? null : day >= nutFall(slot, next) - NUTS.ripe ? "ripe" : "green";
}
/**
* Jedzenie na wspólnej wyspie: każda następna osoba dokłada `each` tego, co jest dla jednej, ale najwyżej o `step` na dobę,
* więc nic nie wyrasta nagle. Tak samo powoli wraca do dawnej ilości, gdy ktoś odejdzie. `keeps` to pamiętane dni: tyle żyje kokos.
*/
var CROWD = {
	each: .8,
	step: .2,
	keeps: 20
};
/** Ile razy więcej jest dziś jedzenia niż dla jednej osoby. */
var shareOf = ({ plenty }) => plenty?.[0] ?? 1;
/** Świt na wspólnej wyspie: jedzenia przybywa albo ubywa o jeden krok. */
function fillIsle({ state }) {
	if (!state.castaways) return;
	const now = shareOf(state), aim = 1 + CROWD.each * (state.castaways - 1), next = aim > now ? Math.min(aim, now + CROWD.step) : Math.max(aim, now - CROWD.step);
	state.plenty = [Math.round(next * 100) / 100, ...state.plenty ?? [1]].slice(0, CROWD.keeps);
}
/** Ile razy więcej kokosów mogło się zawiązać, zanim spadł ten jeden. Dzięki temu nowe najpierw dojrzewają na palmie, a te, które już wiszą, nie znikają. */
function nutShare(plenty, day, slot, turn) {
	if (!plenty) return 1;
	let most = 0;
	for (let when = budding(slot, turn); when <= Math.min(day, nutFall(slot, turn)); when++) most = Math.max(most, plenty[day - when] ?? 1);
	return most || 1;
}
/** Świt: spada kilka nowych kokosów, a po burzy na plażach i w lesie leżą nowe rzeczy zamiast poprzednich. */
function dropFinds(turn, stormy) {
	const { state } = turn, fallen = new Set(Array.from({ length: state.plenty ? NUT_SLOTS : NUTS.most }, (_, i) => i).filter((i) => nutTurn(state.day, i) !== nutTurn(state.day - 1, i)).map((i) => FINDS.nuts + i));
	if (stormy) state.storms++;
	const fresh = (id) => id >= FINDS.fronds && id < FINDS.fronds + FRONDS.most && frondTurn(state.day, id - FINDS.fronds) !== frondTurn(state.day - 1, id - FINDS.fronds);
	for (const [key, ids] of Object.entries(state.gathered)) {
		const early = [...fallen].filter((id) => ids.includes(id - FINDS.nuts + FINDS.hung));
		const left = ids.filter((id) => !fresh(id) && !fallen.has(id) && !fallen.has(id - FINDS.hung + FINDS.nuts) && !(stormy && id >= FINDS.storm && id < FINDS.sprouts));
		if (left.length < ids.length) state.gathered[Number(key)] = [...left, ...early];
	}
	if (stormy) turn.events.push({ type: "stormPassed" });
}
/** Dzień pierwszej burzy. Nie przesuwa generatora losowego, więc świat z tego samego seeda się nie zmienia. */
var firstStorm = (seed) => STORM.first + seed % 3;
/** Po burzy wiadomo już, kiedy przyjdzie następna. */
function planStorm(turn) {
	const { state } = turn;
	if (state.weather === "storm") state.stormDay = state.day + randomInt(turn, STORM.every[0], STORM.every[1]);
}
/** Jutro burza: wiatr i chmury widać już dziś. */
var isBrewing = ({ stormDay, day, weather }) => stormDay === day + 1 && weather !== "storm";
/** Wulkan ucichł: na wyspach stygną nowe obsydianowe skały. Ich miejsca liczy `world/finds.ts`. */
function coolRocks({ state }) {
	const id = ((state.eruptions.at(-1)?.id ?? -1) + 1) % ROCKS.turns;
	forgetRocks(state, id);
	state.eruptions = [...state.eruptions.filter((one) => one.id !== id), {
		id,
		day: state.day
	}];
}
/** Świt: najstarsze skały całkiem zarosły. */
function buryRocks({ state }) {
	const old = state.eruptions.filter(({ day }) => state.day - day >= ERUPTION.gone);
	if (old.length === 0) return;
	for (const { id } of old) forgetRocks(state, id);
	state.eruptions = state.eruptions.filter((one) => !old.includes(one));
}
/** Rozbite skały zwalniają numery dla następnych. */
function forgetRocks(state, turn) {
	const from = FINDS.rocks + turn * ROCKS.each;
	for (const [key, ids] of Object.entries(state.gathered)) if (ids.some((id) => id >= from && id < from + ROCKS.each)) state.gathered[Number(key)] = ids.filter((id) => id < from || id >= from + ROCKS.each);
}
// src/game/eruption.ts
var DAY$2 = 1440;
var crater = liveCenter(zones.findIndex(({ biome }) => biome === "volcano"));
/** Za ile minut będzie pierwsza erupcja. Zależy tylko od świata. */
var firstEruption = (seed) => Math.round((ERUPTION.first[0] + createRng(seed + 1783)() * (ERUPTION.first[1] - ERUPTION.first[0])) * DAY$2);
/** Odległość od krateru w metrach. */
var fromCrater = (p) => Math.hypot(p.x - crater.x, p.z - crater.z);
/** Szansa w procentach, że erupcja trafi w dom w tym miejscu. Im dalej od wulkanu, tym mniejsza. */
var houseRisk = (p) => ERUPTION.house.find(({ within }) => fromCrater(p) < within).chance;
/** Przesuwa odliczanie. Ostrzeżenia i trafienie w dom przychodzą dokładnie raz, także gdy mija dużo minut naraz. */
function stirVolcano(turn, minutes) {
	const { state } = turn, before = state.volcano;
	if (before === void 0) return;
	const after = before - minutes, crossed = (at) => before > at && after <= at;
	state.volcano = after;
	if (crossed(0)) turn.events.push({ type: "eruptionStarted" });
	else if (crossed(ERUPTION.warning) || crossed(ERUPTION.last)) turn.events.push({
		type: "tremor",
		minutes: Math.max(1, Math.round(after))
	});
	if (crossed(-ERUPTION.strikeAt)) strikeHouse(turn);
	if (after > -ERUPTION.lasts) return;
	state.volcano = randomInt(turn, ERUPTION.pause[0] * DAY$2, ERUPTION.pause[1] * DAY$2);
	coolRocks(turn);
	turn.events.push({ type: "eruptionOver" });
}
var roofOf = (house) => piecesOf(house.plan).filter(({ id, kind }) => kind === "roof" && house.built.includes(id));
/** Jedna erupcja trafia najwyżej w jeden dom i zrywa kawałek dachu. Resztę domu zostawia, więc gracz tylko dobudowuje dach. */
function strikeHouse(turn) {
	const { state } = turn, exposed = state.houses.map((house, index) => ({
		index,
		roof: roofOf(house)
	})).filter(({ roof }) => roof.length > 0);
	if (exposed.length === 0) return;
	const { index, roof } = exposed[randomInt(turn, 0, exposed.length - 1)], house = state.houses[index];
	if (!chance(turn, houseRisk(house.place))) return;
	const top = Math.max(...roof.map(({ level }) => level)), high = roof.filter(({ level }) => level === top), hit = high[randomInt(turn, 0, high.length - 1)];
	const beside = high.filter(({ cell }) => [
		0,
		1,
		2,
		3
	].some((way) => neighbour(hit.cell, way) === cell)).slice(0, randomInt(turn, 0, ERUPTION.roof - 1));
	const lost = new Set([hit, ...beside].map(({ id }) => id));
	house.built = house.built.filter((id) => !lost.has(id));
	const { x, z } = fromPlan(house.place, cellCenter(hit.cell));
	turn.events.push({
		type: "houseStruck",
		count: lost.size,
		at: {
			x,
			z
		},
		level: LEVELS[top]
	});
}
// src/game/power.ts
/** Naładowany panel w zasięgu przewodów od tego miejsca. */
var sourceFor = (buildings, { x, z }, needed = 0) => buildings.filter((one) => one.id === "solar" && (one.power ?? 0) > needed && Math.hypot(one.x - x, one.z - z) <= POWER.reach).sort((a, b) => b.power - a.power)[0];
/** Lampa świeci w nocy, dopóki ma prąd. */
var isLit = (state, lamp) => lamp.id === "lamp" && isNight(state) && sourceFor(state.buildings, lamp) !== void 0;
/** Czy gracz stoi w świetle lampy. */
var byLamp = (state) => state.buildings.some((one) => isNear(state, one) && isLit(state, one));
var take$1 = (source, amount) => {
	source.power = Math.max(0, (source.power ?? 0) - amount);
};
/** Prąd przez tyle minut dnia i nocy. Latarka ładuje się sama, gdy gracz stoi przy panelu. */
function flow(state, day, night) {
	const { buildings } = state;
	for (const one of buildings) {
		if (one.id === "solar") one.power = Math.min(POWER.holds, (one.power ?? 0) + day / 60 * POWER.perHour[state.weather]);
		const source = one.id === "lamp" && night > 0 ? sourceFor(buildings, one) : void 0;
		if (source) take$1(source, night / 60 * POWER.lamp);
	}
	if (state.position === null || countItem(state, "flashlight") === 0 || state.charge >= LIGHT.battery) return;
	const source = sourceFor(buildings, state.position);
	if (!source || !isNear(state, source)) return;
	const gained = Math.min(LIGHT.battery - state.charge, (day + night) * POWER.charging, source.power / POWER.flashlight * LIGHT.battery);
	state.charge += gained;
	take$1(source, gained / LIGHT.battery * POWER.flashlight);
}
/** Świt: pompa bierze wodę ze studni i podlewa wszystkie grządki w zasięgu. */
function runPumps({ buildings }) {
	const reaches = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) <= POWER.reach;
	for (const pump of buildings) {
		if (pump.id !== "pump") continue;
		const source = sourceFor(buildings, pump, POWER.pump), well = buildings.find((one) => one.id === "well" && (one.water ?? 0) > 0 && reaches(one, pump));
		const dry = buildings.filter((one) => one.crop && !one.crop.watered && !isRipe(one.crop) && reaches(one, pump));
		if (!source || !well || dry.length === 0) continue;
		take$1(source, POWER.pump);
		well.water--;
		for (const { crop } of dry) crop.watered = true;
	}
}
// src/game/data/raid.ts
/** Te stawia się odcinkami w jednej linii. */
var fences = [
	"palisade",
	"gate",
	"spikes"
];
/** Tyle uderzeń wytrzyma odcinek i co jest potrzebne, żeby go naprawić. */
var toughness = {
	palisade: {
		hits: 10,
		mend: { wood: 1 }
	},
	gate: {
		hits: 8,
		mend: {
			wood: 1,
			twine: 1
		}
	}
};
var isFence = (id) => fences.includes(id);
/** Najazdy kanibali. Czas w minutach gry, odległości w metrach. */
var RAID = {
	/** Najwcześniejszy dzień i tyle musi być warta baza, żeby ktoś się nią zainteresował. */
	from: 12,
	worth: 8,
	/** Przerwa między najazdami w dniach. */
	pause: [6, 10],
	/** Przypływają tylko o tych godzinach. */
	hours: [8, 21],
	/** Tyle wcześniej widać łodzie, a tyle dłużej z wieży strażniczej. */
	warning: 45,
	lookout: 45,
	/** Tyle najwyżej są na brzegu. */
	stays: 220,
	/** Ilu ich jest i co tyle punktów bazy przybywa jeden. */
	size: [3, 7],
	grows: 10,
	/** Szansa w procentach, że zamiast napadać, kogoś gonią, i ilu ich wtedy jest. */
	chase: 40,
	chasers: 3,
	/** Gdy ubędzie taka część, reszta ucieka. */
	rout: .5,
	/** Tak blisko bazy gracz broni jej sam. */
	near: 75,
	/** Rana od zaostrzonych pali. */
	spikes: 16,
	/** Trafienie z wieży i co ile sekund. */
	tower: {
		power: 15,
		pause: 3.6,
		reach: 26
	},
	/** Ile porcji zabiera jeden napastnik. */
	grabs: 5,
	/** Co zostaje w porzuconych łodziach po wygranej. */
	gold: [6, 14],
	pearl: 40
};
/** Tych rzeczy nie da się unieść w biegu. */
var tooHeavy = [
	"wood",
	"hardwood",
	"stone",
	"engine",
	"brokenEngine",
	"brokenPanel",
	"brokenRadio"
];
// src/game/raid.ts
var DAY$1 = 1440;
/** Serce bazy, na które idą napastnicy: spichlerz, dom albo pierwsza porządna budowla. */
function baseHeart(state) {
	const one = granaryOf(state) ?? state.houses[0]?.place ?? state.buildings.find(({ id }) => id === "workshop" || id === "shelter");
	return one ? {
		x: one.x,
		z: one.z,
		zone: one.zone
	} : null;
}
var around = (heart, p, reach) => Math.hypot(heart.x - p.x, heart.z - p.z) <= reach;
var REACH$2 = 40;
var isDefence = ({ id }) => isFence(id) || id === "pier" || id === "watchtower" || id === "bell";
/** Ile jest warta baza. Obrona i pomost się nie liczą, żeby nikt nie bał się jej stawiać. */
function baseWorth(state) {
	const heart = baseHeart(state);
	if (!heart) return 0;
	const rooms = (house) => house.built.filter((id) => id.startsWith("floor")).length;
	return state.buildings.filter((one) => !isDefence(one) && around(heart, one, REACH$2)).length + state.houses.filter(({ place }) => around(heart, place, REACH$2)).reduce((sum, house) => sum + rooms(house), 0) + state.stores.filter((one) => one.items.length > 0 && around(heart, one, REACH$2)).length + state.crew.length * 2;
}
var raidSize = (state) => Math.min(RAID.size[1], RAID.size[0] + Math.floor(Math.max(0, baseWorth(state) - RAID.worth) / RAID.grows));
var standing = (state, id, heart) => state.buildings.filter((one) => one.id === id && around(heart, one, REACH$2)).length;
/** Pojemniki, do których dobierają się napastnicy. */
var loot = (state) => {
	const heart = baseHeart(state);
	return heart ? state.stores.filter((one) => one.kind !== "girder" && one.kind !== "bundle" && !one.level && one.items.some(({ id }) => !tooHeavy.includes(id)) && around(heart, one, REACH$2)) : [];
};
/** Napastnik wyjmuje coś z pojemnika. */
function grab({ state }, box) {
	const slot = box.items.filter(({ id }) => !tooHeavy.includes(id)).sort((a, b) => Number(items[b.id].category === "food") - Number(items[a.id].category === "food") || b.quantity - a.quantity)[0];
	if (!slot || !state.stores.includes(box)) return null;
	const quantity = takeFrom(box.items, slot.id, Math.min(RAID.grabs, countIn(box.items, slot.id)));
	return {
		id: slot.id,
		quantity
	};
}
var add = (list, one) => put(list, one.id, one.quantity);
/** Uratowany zostaje w bazie i od razu zna swoje zajęcie. Gdy nie ma dla niego dachu albo jedzenia, płynie do osady i tam czeka na zaproszenie. */
function rescue(turn, who) {
	const { state } = turn, stays = hiringProblem(state) === null;
	state.freed.push(who);
	if (stays) giveBed(state, who, freeBeds(state)[0]);
	if (stays) state.crew.push({
		who,
		job: captives[who].skill,
		sulk: 0,
		from: state.day,
		made: []
	});
	turn.events.push({
		type: "runawaySaved",
		who,
		stays
	});
}
/** Koniec najazdu: łodzie odpływają, a następne wrócą po kilku dniach. */
function closeRaid(turn) {
	const { runaway, caught } = turn.state.raid ?? {};
	if (runaway !== void 0 && !caught) rescue(turn, runaway);
	delete turn.state.raid;
	turn.state.raidIn = randomInt(turn, RAID.pause[0] * DAY$1, RAID.pause[1] * DAY$1);
}
/** Złapali uciekiniera. Może mu się jeszcze uda następnym razem. */
function loseRunaway(turn) {
	const raid = turn.state.raid;
	turn.events.push({
		type: "runawayLost",
		who: raid.runaway
	});
	raid.caught = true;
}
/** Gracza nie było przy bazie: wynik zależy od obrony i od ludzi. */
function unseen(turn) {
	const { state } = turn, raid = state.raid, heart = baseHeart(state);
	if (heart) {
		const walls = state.buildings.filter((one) => isFence(one.id) && around(heart, one, REACH$2)).length, tower = standing(state, "watchtower", heart) > 0;
		const guard = Math.min(40, walls * 2) + (tower ? 12 + present(state).length * 4 : 0) + (standing(state, "bell", heart) ? 8 : 0) + present(state).length * 5, share = Math.max(0, 1 - guard / (raid.size * 13));
		const stolen = [];
		for (let n = Math.round(raid.size * share); n > 0; n--) {
			const boxes = loot(state), box = boxes[randomInt(turn, 0, Math.max(0, boxes.length - 1))], one = box && grab(turn, box);
			if (one) add(stolen, one);
		}
		const weak = state.buildings.filter((one) => toughness[one.id] && around(heart, one, REACH$2));
		if (share > 0 && weak.length && chance(turn, 60)) weak[randomInt(turn, 0, weak.length - 1)].hurt = toughness.palisade.hits - 2;
		turn.events.push({
			type: "raidReport",
			stolen
		});
		if (raid.runaway !== void 0 && share > .35) loseRunaway(turn);
	}
	closeRaid(turn);
}
/** Czy ktoś w porę zauważy łodzie: dzwon słychać na całej wyspie, a z bliska widać je samemu. */
var isWarned = (state, heart) => {
	return state.site === null && !state.dive && zoneAt(state.zone).island === zoneAt(heart.zone).island && (standing(state, "bell", heart) > 0 || state.position !== null && around(heart, state.position, RAID.near * 1.6));
};
/** Przesuwa odliczanie i przebieg najazdu. */
function stirRaid(turn, minutes) {
	const { state } = turn, heart = baseHeart(state), { raid } = state;
	if (raid) {
		raid.left -= minutes;
		if (raid.left > 0) return;
		if (!heart) return closeRaid(turn);
		if (raid.phase === "coming") {
			raid.phase = "ashore";
			raid.left = RAID.stays;
			if (isWarned(state, heart)) turn.events.push({
				type: "raidLanded",
				size: raid.size,
				...raid.runaway !== void 0 && { runaway: raid.runaway }
			});
			return;
		}
		if (!raid.seen) return unseen(turn);
		turn.events.push({
			type: "raidOver",
			won: false,
			stolen: raid.loot
		});
		return closeRaid(turn);
	}
	if (state.raidIn === void 0) {
		if (state.day >= RAID.from && baseWorth(state) >= RAID.worth) state.raidIn = randomInt(turn, DAY$1, 3 * DAY$1);
		return;
	}
	state.raidIn = Math.max(0, state.raidIn - minutes);
	const hour = state.minute / 60;
	if (state.raidIn > 0 || !heart || hour < RAID.hours[0] || hour > RAID.hours[1] || baseWorth(state) < RAID.worth || state.weather === "storm") return;
	const free = runaways.filter((who) => !state.freed.includes(who)), runaway = free.length && chance(turn, RAID.chase) ? free[randomInt(turn, 0, free.length - 1)] : void 0, chased = runaway === void 0 ? {} : { runaway };
	const lookout = standing(state, "watchtower", heart) > 0;
	state.raid = {
		day: state.day,
		zone: heart.zone,
		phase: "coming",
		size: runaway === void 0 ? raidSize(state) : Math.min(RAID.chasers, raidSize(state)),
		left: RAID.warning + (lookout ? RAID.lookout : 0),
		loot: [],
		...chased
	};
	if (isWarned(state, heart)) turn.events.push({
		type: "raidSighted",
		size: state.raid.size,
		minutes: state.raid.left,
		...chased
	});
}
// src/game/weather.ts
/** Pogoda na jutro. Burza przychodzi w swoim dniu, a dzień przed nią zawsze się chmurzy. */
function nextWeather({ rng, day, stormDay }) {
	const roll = rollWeather(rng);
	return day + 1 >= stormDay ? {
		...roll,
		weather: "storm"
	} : day + 2 === stormDay ? {
		...roll,
		weather: "cloudy"
	} : roll;
}
function rollWeather(rng) {
	const roll = nextRandom(rng);
	let left = roll.value * 100;
	for (const id of Object.keys(weathers)) {
		left -= weathers[id].chance;
		if (left < 0) return {
			weather: id,
			rng: roll.state
		};
	}
	return {
		weather: "sunny",
		rng: roll.state
	};
}
// src/game/day.ts
var DAY = 1440;
var NIGHT_LENGTH = DAY - CLOCK.dusk + CLOCK.dawn;
/** Ile minut minęło od ostatniego świtu. */
var sinceDawn = (minute) => (minute - CLOCK.dawn + DAY) % DAY;
/** Ile z podanych minut wypada w nocy. */
function nightMinutes(state, minutes) {
	const from = sinceDawn(state.minute), to = from + minutes, dusk = DAY - NIGHT_LENGTH;
	return Math.max(0, Math.min(to, DAY) - Math.max(from, dusk)) + Math.max(0, to - DAY - dusk);
}
var untilDawn = (state) => DAY - sinceDawn(state.minute);
var bestWeapon = (state) => state.inventory.map(({ id }) => id).filter((id) => armor(id) < 1).sort((a, b) => armor(a) - armor(b))[0] ?? null;
/** Co grozi nocą graczowi tam, gdzie teraz stoi. */
function nightRisk(state, awake = false) {
	const animal = nightAnimals[zoneAt(state.zone).biome], shelter = isSheltered(state), cover = houseCover(state), indoors = cover === "closed", frail = cover === "frail", campfire = [
		"campfire",
		"fireRing",
		"spit",
		"tripod"
	].some((id) => hasNearby(state, id)), lamp = byLamp(state);
	const atSea = state.sailing !== null, factor = atSea || indoors || lamp ? 0 : shelter && campfire ? 0 : frail ? PROTECTION.palmHouseChance : (shelter ? PROTECTION.shelterChance : 1) * (campfire ? PROTECTION.campfireChance : 1);
	return {
		animal,
		atSea,
		chance: Math.round(animals[animal].chance * factor),
		shelter,
		campfire,
		lamp,
		weapon: awake ? state.hand && armor(state.hand) < 1 ? state.hand : null : bestWeapon(state),
		indoors,
		frail
	};
}
function strike(turn, { animal, shelter, weapon }) {
	const { minDamage, maxDamage } = animals[animal], strength = randomInt(turn, minDamage, maxDamage);
	const amount = Math.round(strength * (shelter ? PROTECTION.shelterDamage : 1) * (weapon ? armor(weapon) : 1));
	if (weapon) useTool(turn, weapon, items[weapon].wear?.hit ?? 0);
	turn.events.push({
		type: "attacked",
		animal,
		amount: Math.min(softened(turn.state, amount, "animal"), Math.ceil(turn.state.health))
	});
	damage(turn, amount, "animal");
}
/** Atak na kogoś, kto w nocy chodzi albo pracuje pod gołym niebem. Światło odstrasza. */
function attackAwake(turn, before, minutes) {
	const dark = nightMinutes(before, minutes), { state } = turn;
	if (dark === 0 || state.sailing !== null || state.swimming || state.site !== null || state.status !== "playing") return;
	const risk = nightRisk(state, true), lit = hasLight(state);
	const whole = risk.chance / 100 * (lit ? PROTECTION.lightChance : 1);
	if (whole > 0 && chance(turn, 100 * (1 - (1 - whole) ** (dark / NIGHT_LENGTH * PROTECTION.awakeFactor)))) strike(turn, risk);
}
/** Świeże jedzenie nie doczeka rana. */
function spoilFood(turn) {
	for (const itemId of Object.keys(items)) {
		const quantity = items[itemId].spoils ? countItem(turn.state, itemId) : 0;
		if (quantity > 0 && removeItem(turn, itemId, quantity)) turn.events.push({
			type: "foodSpoiled",
			itemId,
			quantity
		});
		if (!items[itemId].spoils) continue;
		let stored = [...turn.state.stores.filter(({ kind }) => kind !== "cellar" && kind !== "granary").map((store) => store.items), ...turn.state.boats.map((boat) => boat.cargo)].reduce((sum, list) => sum + takeFrom(list, itemId, countIn(list, itemId)), 0);
		for (const { kind, items: list } of turn.state.stores) {
			const cool = kind === "cellar" || kind === "granary" ? countIn(list, itemId) : 0;
			let bad = 0;
			for (let i = 0; i < cool; i++) if (chance(turn, kind === "cellar" ? 25 : 50)) bad++;
			stored += bad ? takeFrom(list, itemId, bad) : 0;
		}
		if (stored > 0) turn.events.push({
			type: "foodSpoiled",
			itemId,
			quantity: stored,
			stored: true
		});
	}
}
/** Jedzenie leżące na ziemi też nie doczeka rana. */
var rotOnGround = ({ state }) => {
	if (state.dropped.some(({ itemId }) => items[itemId].spoils)) state.dropped = state.dropped.filter(({ itemId }) => !items[itemId].spoils);
};
/** Zebrane jedzenie wraca na mapę, gdy przyjdzie jego dzień. */
function regrow(turn) {
	const { state } = turn, ready = state.regrowing.filter(({ day }) => day <= state.day);
	if (ready.length === 0) return;
	state.regrowing = state.regrowing.filter(({ day }) => day > state.day);
	for (const { zone, kind } of ready) if (kind) {
		const id = FINDS.sprouts + state.sprouted++ % SPROUTS.ids;
		state.sprouts.push({
			zone,
			id,
			kind
		});
		state.gathered[zone] = (state.gathered[zone] ?? []).filter((taken) => taken !== id);
	}
	const same = ready.filter(({ kind }) => !kind);
	if (same.length === 0) return;
	for (const { zone, id } of same) state.gathered[zone] = (state.gathered[zone] ?? []).filter((taken) => taken !== id);
	turn.events.push({
		type: "foodRegrown",
		zones: [...new Set(same.map(({ zone }) => zone))]
	});
}
/** Świt: koniec burzy minionej nocy, nowa pogoda, zepsute i odrośnięte jedzenie. */
function dawn(turn) {
	const next = turn.state;
	if (next.site === null && !next.dive && !isSheltered(next) && countItem(next, "coat") === 0 && !isStormProof(next)) damage(turn, weathers[next.weather].nightDamageWithoutShelter, "storm");
	const boat = next.sailing === null ? void 0 : next.boats[next.sailing];
	if (boat && next.weather === "storm") boat.hull = Math.max(1, boat.hull - SEA.stormNight);
	if (next.status !== "playing") return;
	next.day++;
	next.bitten = false;
	crewMorning(turn);
	spoilFood(turn);
	rotOnGround(turn);
	rotCarcasses(turn);
	ageHides(turn);
	regrow(turn);
	fillIsle(turn);
	for (const [key, list] of Object.entries(next.hunted)) {
		const left = list.filter(({ day }) => day > next.day);
		if (left.length) next.hunted[Number(key)] = left;
		else delete next.hunted[Number(key)];
	}
	const stormy = next.weather === "storm", roll = next.forecast ? {
		weather: next.forecast,
		rng: next.rng
	} : nextWeather({
		...next,
		day: next.day - 1
	});
	delete next.forecast;
	next.rng = roll.rng;
	next.weather = roll.weather;
	dropFinds(turn, stormy);
	buryRocks(turn);
	planStorm(turn);
	const rainy = roll.weather === "rain" || roll.weather === "storm";
	for (const one of next.buildings) if (one.id === "collector") one.water = Math.min(COLLECTOR.holds, (one.water ?? 0) + (rainy ? COLLECTOR.rain : COLLECTOR.dew));
	growGarden(next.buildings, rainy);
	dryHides(next.buildings, rainy);
	springTraps(turn, stormy);
	runPumps(next);
	const thirst = changeStat(turn, "thirst", weathers[roll.weather].thirstBonus);
	turn.events.push({
		type: "dayStarted",
		day: next.day,
		weather: roll.weather,
		thirst
	});
	if (isBrewing(next)) turn.events.push({ type: "stormBrewing" });
}
/** Przesuwa zegar. Zmrok i świt przychodzą same, także w środku czynności. */
function moveClock(turn, minutes) {
	const { state } = turn, dark = isNight(state), left = untilDawn(state);
	const morning = minutes >= left - 1e-6, night = nightMinutes(state, minutes);
	flow(state, minutes - night, night);
	const before = state.minute;
	state.minute = morning ? (CLOCK.dawn + Math.max(0, minutes - left)) % DAY : (state.minute + minutes) % DAY;
	if (morning) dawn(turn);
	if (state.status === "playing") crewWorks(turn, morning ? CLOCK.dawn : before, state.minute < before && !morning ? DAY : state.minute);
	if (!dark && isNight(state) && state.status === "playing") {
		turn.events.push({ type: "nightFell" });
		springTraps(turn);
	}
	if (state.status === "playing") stirVolcano(turn, minutes);
	if (state.status === "playing") stirRaid(turn, minutes);
}
// src/game/turn.ts
/** Ile sekund na ekranie trwa praca. */
var jobSeconds = (work) => Math.min(JOB.longest, work / JOB.perSecond);
/** Ile staminy zabiera praca. Lekka nie męczy. */
var staminaCost = (work, effort) => effort === "hard" ? Math.min(STAMINA.most, work * STAMINA.work) : 0;
/**
* `minutes` to czas, który mija na zegarze: chodzenie, czekanie, żegluga. `work` to praca, która tylko męczy.
* Wykonuje akcję na kopii stanu. Akcja może zwrócić powód odmowy:
* wtedy stan zostaje bez zmian i nic nie kosztuje.
*
* Pod wodą i wpław wolno tylko to, co ma znacznik `underwater`.
* Ciężkiej pracy nie da się zacząć o pustym żołądku ani bez wody, a ani ciężkiej pracy, ani ciosu bez staminy.
*/
function takeTurn(state, { minutes = 0, work = 0, effort = "light", stamina = staminaCost(work, effort), underwater = false }, action) {
	const reject = (reason) => ({
		state,
		events: [{
			type: "actionRejected",
			reason
		}]
	});
	if (state.status !== "playing") return reject("gameOver");
	if (state.dive && !underwater) return reject("underwater");
	if (state.swimming && !underwater) return reject("swimming");
	if (effort === "hard" && state.hunger <= 0) return reject("tooHungry");
	if (effort === "hard" && state.thirst <= 0) return reject("tooThirsty");
	if (stamina > 0 && state.stamina < stamina) return reject("tooTired");
	const turn = {
		state: structuredClone(state),
		events: []
	};
	passTime(turn, minutes, effort);
	tire(turn, work, effort);
	changeStat(turn, "stamina", -stamina);
	burnLight(turn, minutes);
	if (turn.state.status !== "playing") return turn;
	const reason = action(turn);
	if (reason) return reject(reason);
	if (turn.state.hand && !canHold(turn.state, turn.state.hand)) turn.state.hand = null;
	reachMilestones(turn);
	return turn;
}
/** Czy gracz ma tę rzecz i może ją trzymać. Zapalonej pochodni nie ma już w ekwipunku. */
var canHold = (state, id) => items[id].hold !== void 0 && (countItem(state, id) > 0 || id === "torch" && state.light > 0);
/** Światło w ręce zużywa się tylko w ciemności: we wnętrzach i nocą na lądzie. Od gasnącej pochodni od razu zapala się następna, ale pierwszą trzeba czymś zapalić (`fire.ts`), a do latarki sama trafia nowa bateria. Latarka świeci też w wodzie. */
function burnLight(turn, minutes) {
	const { state } = turn, before = state.light;
	if (state.site === null && (!isNight(state) || state.sailing !== null)) return;
	if (state.hand === "flashlight") return drainBattery(turn, minutes);
	if (state.hand !== "torch" || state.swimming) return;
	if (before <= 0) return;
	state.light -= minutes;
	while (state.light <= 0 && removeItem(turn, "torch", 1)) {
		state.light += LIGHT.torch;
		turn.events.push({
			type: "torchLit",
			left: countItem(state, "torch")
		});
	}
	state.light = Math.max(0, state.light);
	if (before > 0 && state.light === 0) turn.events.push({ type: "lightOut" });
	else if (before > LIGHT.low && state.light <= LIGHT.low && countItem(state, "torch") === 0) turn.events.push({
		type: "lightLow",
		minutes: Math.ceil(state.light)
	});
}
function drainBattery(turn, minutes) {
	const { state } = turn, before = state.charge;
	state.charge -= minutes;
	while (state.charge <= 0 && removeItem(turn, "battery", 1)) {
		state.charge += LIGHT.battery;
		turn.events.push({
			type: "batteryLoaded",
			left: countItem(state, "battery")
		});
	}
	state.charge = Math.max(0, state.charge);
	if (state.charge === 0) {
		if (before > 0 || minutes === 0) turn.events.push({ type: "flashlightDead" });
	} else if (before > LIGHT.low && state.charge <= LIGHT.low && countItem(state, "battery") === 0) turn.events.push({
		type: "lightLow",
		minutes: Math.ceil(state.charge),
		flashlight: true
	});
}
/** Zabiera sytość i napojenie za tyle minut wysiłku. */
function tire(turn, minutes, effort) {
	if (minutes <= 0) return;
	const { state } = turn, before = { ...state }, hours = minutes / 60, rate = PER_HOUR[effort];
	changeStat(turn, "hunger", -rate.hunger * hours);
	changeStat(turn, "thirst", -rate.thirst * hours * weathers[state.weather].thirstMod);
	for (const stat of ["hunger", "thirst"]) if (before[stat] > 0 && state[stat] === 0) turn.events.push({
		type: "exhausted",
		stat
	});
}
/** Upływ czasu: zegar, głód, pragnienie, stamina i to, co przynosi noc. */
function passTime(turn, minutes, effort = "light") {
	if (minutes <= 0) return;
	const { state } = turn, before = { ...state }, hours = minutes / 60;
	tire(turn, minutes, effort);
	const pace = STAMINA.perMinute[effort], starved = state.hunger === 0 || state.thirst === 0;
	changeStat(turn, "stamina", pace * minutes * (pace <= 0 ? 1 : starved ? STAMINA.starved : state.hearty ? STAMINA.hearty : 1));
	if (state.hearty) state.hearty -= minutes;
	if ((state.hearty ?? 1) <= 0) delete state.hearty;
	if (before.stamina > 0 && state.stamina === 0) turn.events.push({
		type: "exhausted",
		stat: "stamina"
	});
	if (state.hunger === 0) drain(turn, STARVING.hunger * hours, "hunger");
	if (state.thirst === 0) drain(turn, STARVING.thirst * hours, "thirst");
	if (state.status !== "playing") return;
	ail(turn, minutes);
	burnHearths(turn, minutes);
	if (state.dropped.some(({ burns }) => burns)) state.dropped = state.dropped.flatMap((one) => !one.burns ? [one] : one.burns > minutes ? [{
		...one,
		burns: one.burns - minutes
	}] : []);
	if (effort !== "sleep" && effort !== "sleepInShelter") attackAwake(turn, before, minutes);
	if (turn.state.status === "playing") moveClock(turn, minutes);
}
// src/game/fire.ts
/** Wysiłek przy każdym sposobie. Pocieranie patyków trwa najdłużej i zabiera najwięcej sił. */
var KINDLE = {
	work: {
		hearth: 3,
		torch: 3,
		lighter: 3,
		matches: 4,
		fireSteel: 10,
		sticks: 30
	},
	sticks: 2
};
/** W burzy pod gołym niebem dwa patyki są za mokre. */
var tooWet = (state) => state.weather === "storm" && state.site === null && houseCover(state) === null && !isSheltered(state);
var ready = {
	hearth: (state) => state.site === null && atStation(state, "campfire"),
	torch: (state) => state.light > 0,
	lighter: (state) => countOwned(state, "lighter") > 0,
	fireSteel: (state) => countOwned(state, "fireSteel") > 0 && (countOwned(state, "shavings") > 0 || countOwned(state, "tinder") > 0),
	matches: (state) => countOwned(state, "matches") > 0,
	sticks: (state) => countOwned(state, "stick") >= KINDLE.sticks && !tooWet(state)
};
/** Najwygodniejsze źródło ognia, jakie gracz ma teraz pod ręką. */
var fireSource = (state) => [
	"hearth",
	"torch",
	"lighter",
	"fireSteel",
	"matches",
	"sticks"
].find((one) => ready[one](state)) ?? null;
function useUp(turn, source) {
	if (source === "lighter") useTool(turn, "lighter", 5);
	if (source === "matches") spend(turn, "matches", 1);
	if (source === "sticks") spend(turn, "stick", KINDLE.sticks);
	if (source !== "fireSteel") return;
	spend(turn, countOwned(turn.state, "shavings") > 0 ? "shavings" : "tinder", 1);
	useTool(turn, "fireSteel", 4);
}
/** Podpałka pod ognisko i ile jej trzeba, od najłatwiejszej do zdobycia. Liści palmowych jest najwięcej, więc idą pierwsze. */
var kindling = {
	leaf: 1,
	shavings: 1,
	bark: 1,
	tinder: 1
};
var kindlingOf = (state) => Object.keys(kindling).find((id) => countOwned(state, id) >= kindling[id]) ?? null;
/** Ułożone, ale jeszcze zimne ognisko, trójnóg albo kuchnia. */
var isCold = ({ id, cold }) => isHearth(id) && cold === true;
/** Rozpala ułożone ognisko: podpałka idzie pod patyki, a potem trzeba ją od czegoś zapalić. */
function lightHearth(state, index) {
	const source = fireSource(state), hearth = state.buildings[index];
	return takeTurn(state, {
		work: source ? KINDLE.work[source] : 0,
		effort: source === "sticks" ? "hard" : "light"
	}, (turn) => {
		if (!hearth || !isNear(state, hearth) || !isCold(hearth)) return "notHere";
		if (fuelIn(hearth) <= 0) return "needsFuel";
		const under = kindlingOf(state);
		if (!under) return "needsKindling";
		if (!source) return tooWet(state) ? "tooWetForFire" : "needsFire";
		if (source === "fireSteel" && (under === "shavings" || under === "tinder")) useTool(turn, "fireSteel", 4);
		else useUp(turn, source);
		if (!spend(turn, under, Math.min(kindling[under], countOwned(turn.state, under)))) return "needsKindling";
		delete turn.state.buildings[index].cold;
		turn.events.push({
			type: "fireLit",
			source
		});
	});
}
/** Dokłada do ognia jeden kawałek drewna. Do zimnego też można, na zapas. */
function feedHearth(state, index, log) {
	return takeTurn(state, { work: 2 }, (turn) => {
		const hearth = turn.state.buildings[index];
		if (!hearth || !isNear(state, hearth) || !isHearth(hearth.id)) return "notHere";
		if (!fits(hearth, log)) return "fireFull";
		if (!spend(turn, log, 1)) return "missingMaterials";
		lay(hearth, log);
		turn.events.push({
			type: "fireFed",
			itemId: log,
			minutes: Math.round(burnsFor(hearth))
		});
	});
}
function ignite(turn, source) {
	removeItem(turn, "torch", 1);
	turn.state.light = LIGHT.torch;
	useUp(turn, source);
	turn.events.push({
		type: "torchLit",
		left: countOwned(turn.state, "torch"),
		source
	});
}
/** Pochodnia wzięta do ręki w ciemności zapala się od razu, gdy jest od czego. Patyki trzeba już pocierać samemu. */
function lightInDark(turn) {
	const { state } = turn;
	if (state.hand !== "torch" || state.light > 0 || state.swimming || state.sailing !== null || state.site === null && !isNight(state)) return;
	const source = fireSource(state);
	if (source && source !== "sticks") ignite(turn, source);
	else if (!hasLight(state)) turn.events.push({ type: "torchCold" });
}
// src/game/data/nodes.ts
/** Wszystko, co się rąbie i co zostawia pień. */
var treeKinds = /* @__PURE__ */ new Set([
	"palm",
	"tree",
	"mahogany",
	"acacia",
	"mangrove",
	"pine",
	"deadTree",
	"giantMushroom"
]);
/** Drzewa i głazy nigdy nie odrastają. Mała tratwa potrzebuje około 14 kłód, czyli siedmiu pni z trzech drzew. Pierwsze narzędzia powstają z patyków, włókien i kamieni, które zbiera się rękami. */
var gatherNodes = {
	palm: {
		name: "Palma",
		action: "Rąb",
		work: 35,
		effort: "hard",
		gives: ["trunk"],
		min: 1,
		max: 1,
		needs: "axe",
		spills: true,
		extra: {
			id: "leaf",
			min: 4,
			max: 6
		}
	},
	tree: {
		name: "Drzewo",
		action: "Rąb",
		work: 45,
		effort: "hard",
		gives: ["trunk"],
		min: 2,
		max: 3,
		needs: "axe",
		spills: true,
		extra: {
			id: "branch",
			min: 2,
			max: 3
		}
	},
	mahogany: {
		name: "Mahoń",
		action: "Rąb",
		work: 60,
		effort: "hard",
		gives: ["hardwood"],
		min: 2,
		max: 3,
		needs: "axe",
		spills: true
	},
	acacia: {
		name: "Akacja",
		action: "Rąb",
		work: 40,
		effort: "hard",
		gives: ["trunk"],
		min: 1,
		max: 2,
		needs: "axe",
		spills: true,
		extra: {
			id: "branch",
			min: 2,
			max: 3
		}
	},
	mangrove: {
		name: "Namorzyn",
		action: "Rąb",
		work: 40,
		effort: "hard",
		gives: ["trunk"],
		min: 1,
		max: 2,
		needs: "axe",
		spills: true,
		extra: {
			id: "bark",
			min: 1,
			max: 2
		}
	},
	pine: {
		name: "Sosna",
		action: "Rąb",
		work: 45,
		effort: "hard",
		gives: ["trunk"],
		min: 2,
		max: 3,
		needs: "axe",
		spills: true,
		extra: {
			id: "resin",
			min: 0,
			max: 1
		}
	},
	deadTree: {
		name: "Spalone drzewo",
		action: "Rąb",
		work: 25,
		effort: "hard",
		gives: ["charcoal"],
		min: 2,
		max: 3,
		needs: "axe",
		spills: true
	},
	giantMushroom: {
		name: "Olbrzymi grzyb",
		action: "Rąb",
		work: 25,
		effort: "hard",
		gives: ["bark"],
		min: 3,
		max: 4,
		needs: "axe",
		spills: true,
		extra: {
			id: "fiber",
			min: 2,
			max: 4
		}
	},
	fallenObsidian: {
		name: "Skała z wulkanu",
		action: "Odłup",
		work: 40,
		effort: "hard",
		gives: ["obsidian"],
		min: 2,
		max: 4,
		needs: "hammer",
		orNeeds: "pickaxe",
		spills: true
	},
	obsidianRock: {
		name: "Obsydian",
		action: "Rozbij",
		work: 45,
		effort: "hard",
		gives: ["obsidian"],
		min: 1,
		max: 2,
		needs: "pickaxe",
		orNeeds: "sledge",
		spills: true
	},
	oreVein: {
		name: "Ruda żelaza",
		action: "Rozbij",
		work: 45,
		effort: "hard",
		gives: ["scrap"],
		min: 3,
		max: 5,
		needs: "pickaxe",
		orNeeds: "sledge",
		spills: true
	},
	glowcap: {
		name: "Świecące grzybki",
		action: "Zbierz",
		work: 10,
		effort: "light",
		gives: ["compost"],
		min: 1,
		max: 2,
		regrowDays: 6
	},
	driftwood: {
		name: "Drewno z morza",
		action: "Podnieś",
		work: 3,
		effort: "light",
		gives: ["stick"],
		min: 3,
		max: 4
	},
	stone: {
		name: "Kamień",
		action: "Podnieś",
		work: 3,
		effort: "light",
		gives: ["stone"],
		min: 1,
		max: 1
	},
	shell: {
		name: "Muszla",
		action: "Podnieś",
		work: 3,
		effort: "light",
		gives: ["shell"],
		min: 1,
		max: 1
	},
	coconut: {
		name: "Kokos",
		action: "Podnieś",
		work: 3,
		effort: "light",
		gives: ["coconut"],
		min: 1,
		max: 1
	},
	chest: {
		name: "Skrzynia",
		action: "Otwórz",
		work: 10,
		effort: "light",
		gives: [
			"rope",
			"knife",
			"water"
		],
		min: 1,
		max: 1
	},
	fish: {
		name: "Ławica ryb",
		action: "Łów",
		work: 60,
		effort: "light",
		gives: ["fish"],
		min: 1,
		max: 1,
		chance: 45,
		regrowDays: 6
	},
	berryBush: {
		name: "Jagody",
		action: "Zbierz",
		work: 15,
		effort: "light",
		gives: ["berries"],
		min: 2,
		max: 3,
		regrowDays: 6
	},
	leafPlant: {
		name: "Duże liście",
		action: "Zbierz",
		work: 15,
		effort: "light",
		gives: ["leaf"],
		min: 3,
		max: 5,
		regrowDays: 4
	},
	vine: {
		name: "Liana",
		action: "Zerwij",
		work: 25,
		effort: "hard",
		gives: ["vine"],
		min: 3,
		max: 4,
		regrowDays: 6,
		roams: true
	},
	stickPile: {
		name: "Patyki",
		action: "Zbierz",
		work: 8,
		effort: "light",
		gives: ["stick"],
		min: 2,
		max: 4
	},
	fallenFrond: {
		name: "Liść palmowy",
		action: "Podnieś",
		work: 3,
		effort: "light",
		gives: ["leaf"],
		min: 1,
		max: 1
	},
	fiberPlant: {
		name: "Włóknista trawa",
		action: "Zbierz",
		work: 10,
		effort: "light",
		gives: ["fiber"],
		min: 4,
		max: 6,
		regrowDays: 4
	},
	vestCase: {
		name: "Skrzynia z kamizelką",
		action: "Otwórz",
		work: 10,
		effort: "light",
		gives: ["kevlar"],
		min: 1,
		max: 1
	},
	armourStand: {
		name: "Zbroja konkwistadora",
		action: "Zdejmij",
		work: 15,
		effort: "light",
		gives: ["cuirass", "morion"],
		all: true,
		min: 1,
		max: 1
	},
	oldSack: {
		name: "Stary worek",
		action: "Weź",
		work: 5,
		effort: "light",
		gives: ["sack"],
		min: 1,
		max: 1
	},
	aloePlant: {
		name: "Aloes",
		action: "Zerwij",
		work: 10,
		effort: "light",
		gives: ["aloe"],
		min: 1,
		max: 2,
		regrowDays: 5,
		roams: true
	},
	guacoPlant: {
		name: "Guako",
		action: "Zerwij",
		work: 10,
		effort: "light",
		gives: ["guaco"],
		min: 1,
		max: 2,
		regrowDays: 5,
		roams: true
	},
	firstAidBox: {
		name: "Skrzynka z lekami",
		action: "Otwórz",
		work: 8,
		effort: "light",
		gives: [
			"bandage",
			"pills",
			"pills",
			"antidote",
			"medkit"
		],
		min: 1,
		max: 2
	},
	compassCase: {
		name: "Kompas z mostka",
		action: "Weź",
		work: 6,
		effort: "light",
		gives: ["compass"],
		min: 1,
		max: 1
	},
	mapCase: {
		name: "Zwinięta mapa",
		action: "Weź",
		work: 5,
		effort: "light",
		gives: ["map"],
		min: 1,
		max: 1
	},
	agavePlant: {
		name: "Agawa",
		action: "Zetnij",
		work: 18,
		effort: "light",
		gives: ["agave"],
		min: 2,
		max: 3,
		needs: "knife",
		regrowDays: 6,
		roams: true
	},
	bambooClump: {
		name: "Bambus",
		action: "Zetnij",
		work: 25,
		effort: "hard",
		gives: ["bamboo"],
		min: 6,
		max: 8,
		needs: "knife",
		regrowDays: 5,
		roams: true
	},
	reedBed: {
		name: "Trzciny",
		action: "Zetnij",
		work: 14,
		effort: "light",
		gives: ["reed"],
		min: 5,
		max: 7,
		needs: "knife",
		regrowDays: 4
	},
	fallenLog: {
		name: "Zwalony pień",
		action: "Okoruj",
		work: 18,
		effort: "light",
		gives: ["bark"],
		min: 4,
		max: 6,
		needs: "knife",
		regrowDays: 8
	},
	resinStump: {
		name: "Pień z żywicą",
		action: "Zbierz",
		work: 14,
		effort: "light",
		gives: ["resin"],
		min: 2,
		max: 3,
		needs: "knife",
		regrowDays: 6
	},
	clayPit: {
		name: "Glina",
		action: "Kop",
		work: 35,
		effort: "hard",
		gives: ["clay"],
		min: 5,
		max: 7,
		needs: "shovel",
		regrowDays: 7
	},
	boulder: {
		name: "Głaz",
		action: "Rozbij",
		work: 40,
		effort: "hard",
		gives: ["stone"],
		min: 8,
		max: 11,
		needs: "pickaxe",
		orNeeds: "sledge",
		spills: true
	},
	bananaPlant: {
		name: "Bananowiec",
		action: "Zbierz",
		work: 15,
		effort: "light",
		gives: ["banana"],
		min: 2,
		max: 3,
		regrowDays: 10
	},
	mangoTree: {
		name: "Drzewko mango",
		action: "Zbierz",
		work: 15,
		effort: "light",
		gives: ["mango"],
		min: 2,
		max: 3,
		regrowDays: 10
	},
	pineapplePlant: {
		name: "Ananas",
		action: "Zerwij",
		work: 10,
		effort: "light",
		gives: ["pineapple"],
		min: 1,
		max: 2,
		regrowDays: 10
	},
	wildPotato: {
		name: "Dziki batat",
		action: "Wykop",
		work: 20,
		effort: "hard",
		gives: ["sweetPotato"],
		min: 2,
		max: 3,
		needs: "shovel"
	},
	wildCorn: {
		name: "Dzika kukurydza",
		action: "Zerwij",
		work: 12,
		effort: "light",
		gives: ["corn"],
		min: 1,
		max: 2
	},
	toolbox: {
		name: "Skrzynka z narzędziami",
		action: "Otwórz",
		work: 10,
		effort: "light",
		gives: [
			"saw",
			"pliers",
			"wrench"
		],
		all: true,
		min: 1,
		max: 1
	},
	scrapPile: {
		name: "Złom",
		action: "Zbierz",
		work: 15,
		effort: "light",
		gives: ["scrap"],
		min: 3,
		max: 4
	},
	plating: {
		name: "Blacha z wraku",
		action: "Odkręć",
		work: 30,
		effort: "hard",
		gives: ["sheet"],
		min: 1,
		max: 2,
		needs: "wrench"
	},
	fuelCan: {
		name: "Kanister",
		action: "Zabierz",
		work: 5,
		effort: "light",
		gives: ["fuel"],
		min: 1,
		max: 2
	},
	oilSeep: {
		name: "Złoże ropy",
		action: "Nabierz",
		work: 30,
		effort: "light",
		gives: ["crude"],
		min: 3,
		max: 4,
		needs: "pot",
		regrowDays: 4
	},
	washedCan: {
		name: "Kanister z morza",
		action: "Zabierz",
		work: 5,
		effort: "light",
		gives: ["fuel"],
		min: 1,
		max: 1
	},
	fuelDrum: {
		name: "Beczka paliwa",
		action: "Przelej",
		work: 15,
		effort: "light",
		gives: ["fuel"],
		min: 2,
		max: 3
	},
	wreckEngine: {
		name: "Silnik z wraku",
		action: "Odkręć",
		work: 60,
		effort: "hard",
		gives: ["brokenEngine"],
		min: 1,
		max: 1,
		needs: "wrench"
	},
	wiring: {
		name: "Przewody z wraku",
		action: "Wytnij",
		work: 15,
		effort: "light",
		gives: ["wire"],
		min: 3,
		max: 5,
		needs: "pliers"
	},
	console: {
		name: "Konsola",
		action: "Rozbierz",
		work: 25,
		effort: "light",
		gives: ["electronics"],
		min: 2,
		max: 2,
		needs: "pliers"
	},
	wreckPanel: {
		name: "Panel słoneczny z wraku",
		action: "Odkręć",
		work: 30,
		effort: "hard",
		gives: ["brokenPanel"],
		min: 1,
		max: 1,
		needs: "wrench"
	},
	wreckRadio: {
		name: "Radio pokładowe",
		action: "Zabierz",
		work: 20,
		effort: "light",
		gives: ["brokenRadio"],
		min: 1,
		max: 1
	},
	mastPart: {
		name: "Segment masztu",
		action: "Odkręć",
		work: 70,
		effort: "hard",
		gives: [],
		leaves: "girder",
		min: 1,
		max: 1,
		needs: "wrench"
	},
	sailRoll: {
		name: "Zwój płótna",
		action: "Zabierz",
		work: 5,
		effort: "light",
		gives: ["sailcloth"],
		min: 1,
		max: 1
	},
	tar: {
		name: "Smoła",
		action: "Zbierz",
		work: 15,
		effort: "light",
		gives: ["tar"],
		min: 1,
		max: 1
	},
	urn: {
		name: "Urna",
		action: "Zajrzyj",
		work: 5,
		effort: "light",
		gives: [
			"rope",
			"tar",
			"torch"
		],
		min: 1,
		max: 1
	},
	altar: {
		name: "Ołtarz",
		action: "Zabierz",
		work: 10,
		effort: "light",
		gives: ["obsidian"],
		min: 1,
		max: 1
	},
	barrel: {
		name: "Beczka",
		action: "Otwórz",
		work: 5,
		effort: "light",
		gives: [
			"rope",
			"tar",
			"water"
		],
		min: 1,
		max: 1
	},
	strongbox: {
		name: "Skrzynia kapitana",
		action: "Otwórz",
		work: 10,
		effort: "light",
		gives: ["compass"],
		min: 1,
		max: 1
	},
	crate: {
		name: "Skrzynka wojskowa",
		action: "Otwórz",
		work: 5,
		effort: "light",
		gives: [
			"cannedFood",
			"cannedFood",
			"medkit",
			"battery"
		],
		min: 1,
		max: 1
	},
	locker: {
		name: "Szafka oficera",
		action: "Otwórz",
		work: 10,
		effort: "light",
		gives: ["flashlight"],
		min: 1,
		max: 1,
		extra: {
			id: "lighter",
			min: 1,
			max: 1
		}
	},
	motor: {
		name: "Silnik z ciężarówki",
		action: "Odkręć",
		work: 45,
		effort: "hard",
		gives: ["engine"],
		min: 1,
		max: 1
	},
	nest: {
		name: "Gniazdo",
		action: "Przeszukaj",
		work: 12,
		effort: "light",
		gives: [],
		hint: true,
		min: 1,
		max: 1
	},
	ironKey: {
		name: "Gniazdo",
		action: "Przeszukaj",
		work: 12,
		effort: "light",
		gives: [],
		key: 0,
		min: 1,
		max: 1
	},
	captainKey: {
		name: "Klucz kapitana",
		action: "Weź",
		work: 3,
		effort: "light",
		gives: [],
		key: 1,
		min: 1,
		max: 1
	},
	helenaCase: {
		name: "Walizka z inicjałami H. W.",
		action: "Otwórz",
		work: 10,
		effort: "light",
		gives: [],
		page: true,
		min: 1,
		max: 1
	},
	tablet: {
		name: "Kamienna tablica",
		action: "Odrysuj",
		work: 15,
		effort: "light",
		gives: [],
		page: true,
		min: 1,
		max: 1
	},
	friarBook: {
		name: "Księga zakonnika",
		action: "Zabierz",
		work: 5,
		effort: "light",
		gives: [],
		page: true,
		min: 1,
		max: 1
	},
	letter: {
		name: "Stary list",
		action: "Zabierz",
		work: 5,
		effort: "light",
		gives: [],
		page: true,
		min: 1,
		max: 1
	},
	report: {
		name: "Wojskowe papiery",
		action: "Zabierz",
		work: 5,
		effort: "light",
		gives: [],
		page: true,
		min: 1,
		max: 1
	},
	stationLog: {
		name: "Papiery ze stacji",
		action: "Zabierz",
		work: 8,
		effort: "light",
		gives: [],
		page: true,
		min: 1,
		max: 1
	},
	fieldNotes: {
		name: "Obóz Heleny",
		action: "Przeszukaj",
		work: 12,
		effort: "light",
		gives: [],
		page: true,
		min: 1,
		max: 1
	},
	heartSafe: {
		name: "Sejf",
		action: "Otwórz",
		work: 20,
		effort: "light",
		gives: [],
		heart: true,
		min: 1,
		max: 1
	},
	cableDrum: {
		name: "Bęben z kablem",
		action: "Odwiń",
		work: 25,
		effort: "light",
		gives: ["cable"],
		min: 2,
		max: 2
	},
	batteryBox: {
		name: "Pudło baterii",
		action: "Otwórz",
		work: 5,
		effort: "light",
		gives: ["battery"],
		min: 2,
		max: 3
	},
	suitcase: {
		name: "Walizka",
		action: "Przeszukaj",
		work: 10,
		effort: "light",
		gives: [
			"medkit",
			"torch",
			"rope",
			"water"
		],
		min: 1,
		max: 1,
		extra: {
			id: "matches",
			min: 0,
			max: 3
		}
	},
	shipBox: {
		name: "Skrzynia ładunkowa",
		action: "Otwórz",
		work: 10,
		effort: "light",
		gives: [
			"rope",
			"cannedFood",
			"tar",
			"stone"
		],
		min: 1,
		max: 2,
		extra: {
			id: "matches",
			min: 1,
			max: 4
		}
	},
	goldChest: {
		name: "Skrzynia ze skarbem",
		action: "Otwórz",
		work: 5,
		effort: "light",
		gives: ["gold"],
		min: 8,
		max: 15
	},
	airRack: {
		name: "Butla tlenowa",
		action: "Zabierz",
		work: 2,
		effort: "light",
		gives: ["airTank"],
		min: 1,
		max: 1
	},
	divingGear: {
		name: "Płetwy nurka",
		action: "Zabierz",
		work: 2,
		effort: "light",
		gives: ["fins"],
		min: 1,
		max: 1
	},
	clam: {
		name: "Małż",
		action: "Otwórz",
		work: 12,
		effort: "light",
		gives: ["shell"],
		min: 1,
		max: 1,
		extra: {
			id: "pearl",
			min: 0,
			max: 1
		},
		needs: "knife",
		regrowDays: 14
	},
	grouper: {
		name: "Granik",
		action: "Ugódź",
		work: 8,
		effort: "light",
		gives: ["fish"],
		min: 1,
		max: 1,
		regrowDays: 8,
		needs: "spear"
	},
	timber: {
		name: "Belki z wraku",
		action: "Zabierz",
		work: 5,
		effort: "light",
		gives: ["hardwood"],
		min: 1,
		max: 2
	}
};
// src/game/crafting.ts
/** Receptury, z których powstaje materiał, od podstawowej. */
var makers = /* @__PURE__ */ new Map();
for (const id of Object.keys(recipes)) {
	const { category, result } = recipes[id];
	if (category === "materials" && result.kind === "item") makers.set(result.id, [...makers.get(result.id) ?? [], id]);
}
/** To, co można też po prostu znaleźć. Gdy tego brakuje, gracz ma iść zbierać. */
var found = /* @__PURE__ */ new Set([...gatherNodes.stickPile.gives, ...gatherNodes.fiberPlant.gives]);
var copy = (d) => ({
	stock: new Map(d.stock),
	made: new Map(d.made),
	steps: new Map(d.steps),
	missing: { ...d.missing }
});
var short = (needs) => needsList(needs).reduce((sum, [, count]) => sum + count, 0);
/** Zabiera materiał z tego, co już zrobione, potem z zapasów, a resztę dorabia. */
function take(draft, id, wanted, around) {
	let left = wanted, next = draft;
	const use = (from, have) => {
		const part = Math.min(left, have);
		from.set(id, have - part);
		left -= part;
	}, { owned, near } = around;
	use(next.made, next.made.get(id) ?? 0);
	use(next.stock, next.stock.get(id) ?? owned(id));
	if (left === 0) return next;
	const options = (makers.get(id) ?? []).filter((one) => !recipes[one].station || near(recipes[one].station)), ready = options.filter((one) => (recipes[one].tools ?? []).every(around.tool));
	const thrifty = ready.sort((a, b) => (recipes[b].count ?? 1) - (recipes[a].count ?? 1));
	const maker = thrifty.find((one) => short(make(copy(next), one, Math.ceil(left / (recipes[one].count ?? 1)), around).missing) === short(next.missing)) ?? (options[0] && ready.includes(options[0]) ? options[0] : thrifty[0]) ?? options[0];
	if (maker && !(found.has(id) && ready.length === 0)) {
		const { count = 1 } = recipes[maker], times = Math.ceil(left / count), tried = make(copy(next), maker, times, around);
		if (short(tried.missing) === short(next.missing) || !found.has(id)) {
			next = tried;
			next.made.set(id, (next.made.get(id) ?? 0) + times * count - left);
			return next;
		}
	}
	next.missing[id] = (next.missing[id] ?? 0) + left;
	return next;
}
/** Jedna receptura. Z zamienników wybiera pierwszy, na który wystarczy. */
function make(draft, id, times, around, set) {
	const { requirements, or = [] } = recipes[id], sets = [requirements, ...or];
	const tried = (set === void 0 ? sets : [sets[set] ?? requirements]).map((needs) => needsList(needs).reduce((next, [item, count]) => take(next, item, count * times, around), copy(draft)));
	const best = tried.find((one) => short(one.missing) === short(draft.missing)) ?? tried[0];
	const before = best.steps.get(id) ?? 0;
	best.steps.delete(id);
	best.steps.set(id, before + times);
	return best;
}
/** Zapasy obok gracza policzone raz na stan gry, bo księga pyta o nie tysiące razy, a skrzyń mogą być setki. Stan nigdy się nie zmienia, tylko powstaje nowy. */
var counted = /* @__PURE__ */ new WeakMap();
function stockOf(state) {
	let stock = counted.get(state);
	if (!stock) {
		stock = /* @__PURE__ */ new Map();
		for (const list of [state.inventory, ...containersNearby(state).map((box) => box.items)]) for (const { id, quantity } of list) stock.set(id, (stock.get(id) ?? 0) + quantity);
		counted.set(state, stock);
	}
	return stock;
}
/** To samo co `countOwned`, ale z pamięcią. Tylko dla gotowego stanu, nigdy dla tego, który akcja właśnie zmienia. */
var ownedNow = (state, id) => items[id].heavy ? countOwned(state, id) : stockOf(state).get(id) ?? 0;
var aroundPlayer = (state) => {
	const owned = (id) => ownedNow(state, id);
	return {
		owned,
		tool: (id) => owned(id) > 0 || id === "knife" && owned("shellBlade") > 0 || hasTool({
			...state,
			stores: [],
			boats: []
		}, id),
		near: (id) => atStation(state, id)
	};
};
var planFrom = (draft, { owned, tool }) => {
	const positive = (list) => Object.fromEntries([...list].filter(([, count]) => count > 0));
	const steps = [...draft.steps].map(([id, times]) => ({
		id,
		times
	}));
	return {
		steps,
		missing: draft.missing,
		spare: positive(draft.made),
		spent: positive([...draft.stock].map(([id, left]) => [id, owned(id) - left])),
		tools: [...new Set(steps.flatMap(({ id }) => recipes[id].tools ?? []))].filter((id) => !tool(id)),
		work: steps.reduce((sum, { id, times }) => sum + recipes[id].work * times, 0)
	};
};
var empty = () => ({
	stock: /* @__PURE__ */ new Map(),
	made: /* @__PURE__ */ new Map(),
	steps: /* @__PURE__ */ new Map(),
	missing: {}
});
/** Jak zrobić tę rzecz z tego, co gracz ma teraz. `set` wybiera zestaw składników, gdy gracz sam je ułożył. */
function planCraft(state, id, times = 1, set) {
	const around = aroundPlayer(state);
	return planFrom(make(empty(), id, times, around, set), around);
}
var inBulk = (id) => ["materials", "food"].includes(recipes[id].category);
/** Ile zużywa się narzędzie, którym robi się tę recepturę podaną liczbę razy. */
var craftWear = (tool, times) => (items[tool].wear?.craft ?? 0) * times;
// src/game/data/ranged.ts
var shooters = {
	bow: {
		ammo: "arrow",
		power: 44,
		speed: 38,
		gravity: 7,
		pull: .9,
		load: .5,
		stamina: 7,
		wear: 2,
		straight: 34,
		aim: 55,
		uses: 4,
		best: {
			ammo: "obsidianArrow",
			power: 66,
			uses: 8
		}
	},
	crossbow: {
		ammo: "bolt",
		power: 72,
		speed: 50,
		gravity: 5,
		pull: 0,
		load: 2.6,
		stamina: 4,
		wear: 1.5,
		straight: 50,
		aim: 70,
		uses: 5
	},
	spear: {
		ammo: "spear",
		power: 46,
		speed: 25,
		gravity: 9.8,
		pull: .6,
		load: .8,
		stamina: 12,
		straight: 18,
		aim: 30
	},
	stickSpear: {
		ammo: "stickSpear",
		power: 27,
		speed: 22,
		gravity: 9.8,
		pull: .5,
		load: .7,
		stamina: 9,
		straight: 12,
		aim: 22
	},
	bambooSpear: {
		ammo: "bambooSpear",
		power: 35,
		speed: 24,
		gravity: 9.8,
		pull: .6,
		load: .8,
		stamina: 11,
		straight: 16,
		aim: 27
	},
	harpoon: {
		ammo: "harpoon",
		power: 58,
		speed: 20,
		gravity: 8,
		pull: .6,
		load: 1.4,
		stamina: 12,
		straight: 14,
		aim: 14,
		rope: 14,
		water: true
	},
	speargun: {
		ammo: "speargun",
		power: 85,
		speed: 27,
		gravity: 5,
		pull: 0,
		load: 2.4,
		stamina: 4,
		straight: 22,
		aim: 22,
		rope: 22,
		water: true
	},
	stone: {
		ammo: "stone",
		power: 14,
		speed: 25,
		gravity: 9.8,
		pull: .4,
		load: .6,
		stamina: 4,
		straight: 14,
		aim: 24
	},
	stick: {
		ammo: "stick",
		power: 8,
		speed: 20,
		gravity: 9.8,
		pull: .4,
		load: .6,
		stamina: 3,
		straight: 9,
		aim: 16
	},
	torch: {
		ammo: "torch",
		power: 16,
		speed: 17,
		gravity: 9.8,
		pull: .4,
		load: .8,
		stamina: 4,
		straight: 7,
		aim: 13,
		fire: true
	}
};
var SHOOTING = {
	/** Część siły i prędkości przy samym dotknięciu przycisku. */
	weak: .4,
	/** Trafienie w stworzenie, które nie zauważyło gracza. */
	ambush: 2,
	/** Tyle minut pali się rzucona pochodnia i na tyle metrów odstrasza. */
	burns: 45,
	scares: 6,
	/** Najwięcej rzeczy, które mogą leżeć po strzałach. Najstarsze przepadają. */
	lying: 40,
	/** Tyle miejsc z rzeczami wyrzuconymi z plecaka mieści się w świecie. Te nigdy nie przepadają. */
	laid: 400,
	/** Gdy leży ich więcej niż tyle, odłamki i gałęzie układają się w stosy zamiast leżeć osobno. */
	loose: 250,
	/** Z tylu metrów gracz sam podnosi pocisk. */
	pick: 1.3,
	/** Z tylu metrów sięga po rzeczy, które sam położył. */
	reach: 1.7
};
// src/game/data/sites.ts
/** Kolejność jest zapisana w grze, więc nowe miejsca dopisuj na końcu. */
var sites = [
	{
		name: "Grota Rozbitków",
		kind: "cave",
		zone: 0
	},
	{
		name: "Świątynia Jaguara",
		kind: "temple",
		zone: 10
	},
	{
		name: "Jaskinia Nietoperzy",
		kind: "cave",
		zone: 1,
		tunnel: {
			cells: 7,
			loot: [
				"goldChest",
				"tar",
				"tar"
			]
		}
	},
	{
		name: "Bunkier nad Zatoką",
		kind: "bunker",
		zone: 14,
		tunnel: {
			cells: 9,
			loot: [
				"crate",
				"batteryBox",
				"airRack"
			]
		}
	},
	{
		name: "Fort San Rafael",
		kind: "fort",
		zone: 12
	},
	{
		name: "Głęboka Jaskinia",
		kind: "cave",
		zone: 7,
		tunnel: {
			cells: 26,
			loot: [
				"goldChest",
				"goldChest",
				"airRack",
				"tar",
				"tar"
			]
		}
	},
	{
		name: "Leśny Bunkier",
		kind: "bunker",
		zone: 15,
		tunnel: {
			cells: 13,
			loot: [
				"motor",
				"crate",
				"batteryBox",
				"airRack"
			]
		}
	},
	{
		name: "Jaskinia Przypływu",
		kind: "cave",
		zone: 16,
		tunnel: {
			cells: 13,
			loot: [
				"goldChest",
				"airRack",
				"tar"
			]
		}
	},
	{
		name: "Fort Santa Cruz",
		kind: "fort",
		zone: 13
	},
	{
		name: "Świątynia Węża",
		kind: "temple",
		zone: 11
	},
	{
		name: "Mglista Jaskinia",
		kind: "cave",
		zone: 23,
		tunnel: {
			cells: 13,
			loot: [
				"goldChest",
				"airRack",
				"tar"
			]
		}
	}
];
/** Od tego numeru zaczynają się wnętrza w `gathered`, żeby nie myliły się z heksami. */
var INSIDE = 100;
var insideKey = (site) => INSIDE + site;
function siteAt(id) {
	const site = sites[id];
	if (!site) throw new Error(`Nie ma miejsca ${id}`);
	return site;
}
// src/game/data/wrecks.ts
/** Od tego numeru zaczynają się wraki w `gathered`. */
var UNDERWATER = 200;
var wreckKey = (wreck) => UNDERWATER + wreck;
// src/game/state.ts
var AT_SEA = 1e3;
/** Numer miejsca, w którym jest gracz: heks, wnętrze, morze albo wrak. */
var placeKey = ({ zone, site, sailing, dive }) => dive ? wreckKey(dive.wreck) : sailing !== null ? AT_SEA : site === null ? zone : insideKey(site);
function newGame(seed) {
	const { weather, rng } = rollWeather(seed >>> 0);
	return {
		seed: seed >>> 0,
		scattered: true,
		rng,
		status: "playing",
		day: 1,
		minute: CLOCK.dawn,
		zone: START.zone,
		site: null,
		sailing: null,
		dive: null,
		air: 0,
		light: 0,
		charge: 0,
		hand: null,
		swimming: false,
		tunnel: null,
		bitten: false,
		position: null,
		discovered: zones.map((_, id) => id === START.zone),
		seen: [],
		health: 100,
		hunger: 100,
		thirst: 100,
		stamina: 100,
		inventory: START.items.map((slot) => ({ ...slot })),
		weather,
		stormDay: firstStorm(seed >>> 0),
		storms: 0,
		milestones: [],
		mastered: [],
		tribe: {
			trust: 0,
			met: false,
			angry: false
		},
		freed: [],
		crew: [],
		gathered: {},
		regrowing: [],
		sprouts: [],
		sprouted: 0,
		shotWear: {},
		eruptions: [],
		hunted: {},
		boats: [],
		buildings: [],
		houses: [],
		stores: [],
		dropped: [],
		carrying: null,
		journal: [],
		volcano: firstEruption(seed >>> 0),
		stats: {
			itemsCrafted: 0,
			distanceTraveled: 0,
			foodEaten: 0
		}
	};
}
// src/game/shooting.ts
/** Kładzie rzeczy z plecaka na ziemi. Takie same leżące obok układa na jednym stosie. Zwraca false, gdy leży już za dużo. */
function layDown({ state }, one, apart = false) {
	const { itemId, site, x, y, z, quantity = 1 } = one;
	const loose = state.dropped.filter((o) => o.quantity !== void 0).length, pile = items[itemId].stack > 1 && !(apart && loose < SHOOTING.loose) ? state.dropped.findIndex((o) => o.quantity !== void 0 && o.itemId === itemId && o.site === site && Math.hypot(o.x - x, o.z - z) < 1.5 && Math.abs(o.y - y) < 1) : -1;
	if (pile >= 0) {
		state.dropped = state.dropped.map((o, i) => i === pile ? {
			...o,
			quantity: o.quantity + quantity
		} : o);
		return true;
	}
	if (loose >= SHOOTING.laid) return false;
	state.dropped = [...state.dropped, {
		...one,
		quantity
	}];
	return true;
}
/**
* Oddaje zrobioną rzecz: do plecaka, a czego nie zmieści, to kładzie przed graczem, więc robota nigdy się nie marnuje.
* Zwraca false, gdy nie ma gdzie położyć: w wodzie, na tratwie, gdy na ziemi leży już za dużo, albo gdy to woda, która potrzebuje naczynia.
*/
function handOver(turn, itemId, quantity, feet, wear) {
	const { state } = turn, fits = Math.min(quantity, bagRoom(state, itemId)), left = quantity - fits;
	if (fits > 0) {
		addItem(turn, itemId, fits);
		if (wear !== void 0) state.inventory.filter(({ id }) => id === itemId).at(-1).wear = wear;
	}
	if (left <= 0) return true;
	if (state.sailing !== null || state.swimming || state.dive || !state.position || waters.includes(itemId)) return false;
	const { x, y, z } = feet ?? {
		...state.position,
		y: 0
	}, single = items[itemId].stack === 1;
	for (let i = 0; i < (single ? left : 1); i++) if (!layDown(turn, {
		itemId,
		site: state.site,
		x: x + i * .35,
		y,
		z,
		quantity: single ? 1 : left,
		...wear !== void 0 && { wear }
	})) return false;
	turn.events.push({
		type: "laidAtFeet",
		itemId,
		quantity: left
	});
	return true;
}
/** Najbliższa rzecz położona na ziemi, którą gracz może podnieść przyciskiem. */
function laidNear({ position, dropped, site, sailing, swimming }, y) {
	if (!position || sailing !== null || swimming) return -1;
	let best = -1, away = 1e400;
	dropped.forEach((one, i) => {
		const d = Math.hypot(one.x - position.x, one.z - position.z);
		if (one.quantity !== void 0 && one.site === site && d < away && d < (items[one.itemId].heavy ? HANDS.reach : SHOOTING.reach) && Math.abs(one.y - y) < 2) {
			best = i;
			away = d;
		}
	});
	return best;
}
/** Wszystkie takie same rzeczy leżące obok, jako numery w `dropped`: odłamki głazu podnosi się garścią. */
function handful({ dropped, position, site }, index) {
	const one = dropped[index];
	if (one.quantity === void 0 || items[one.itemId].stack === 1 || !position) return [index];
	return [index, ...dropped.flatMap((o, i) => i !== index && o.quantity !== void 0 && o.itemId === one.itemId && o.site === site && Math.hypot(o.x - position.x, o.z - position.z) < SHOOTING.reach && Math.abs(o.y - one.y) < 2 ? [i] : [])];
}
/** Podnosi rzecz z ziemi, a z drobiazgów wszystkie takie same obok. Rzucona broń wraca od razu do pustej ręki, a pień bierze się w obie. */
function pickUp(state, index) {
	return takeTurn(state, {}, (turn) => {
		const one = state.dropped[index];
		if (!one || one.site !== state.site) return "missingItem";
		if (state.carrying) return "handsFull";
		if (items[one.itemId].heavy) {
			turn.state.dropped.splice(index, 1);
			turn.state.carrying = one.itemId;
			turn.state.hand = null;
			turn.events.push({
				type: "shouldered",
				itemId: one.itemId
			});
			return;
		}
		const all = handful(state, index), room = bagRoom(state, one.itemId);
		if (room < 1) return "inventoryFull";
		let taken = 0;
		const left = /* @__PURE__ */ new Map();
		for (const i of all) {
			const have = state.dropped[i].quantity ?? 1, part = Math.min(have, room - taken);
			taken += part;
			left.set(i, have - part);
		}
		if (one.wear !== void 0) turn.state.inventory.push({
			id: one.itemId,
			quantity: 1,
			wear: one.wear
		});
		else put(turn.state.inventory, one.itemId, taken);
		turn.state.dropped = turn.state.dropped.flatMap((o, i) => {
			const rest = left.get(i);
			return rest === void 0 ? [o] : rest > 0 ? [{
				...o,
				quantity: rest
			}] : [];
		});
		if (one.quantity === void 0 && !turn.state.hand && shooters[one.itemId]) turn.state.hand = one.itemId;
		turn.events.push({
			type: "itemFound",
			itemId: one.itemId,
			quantity: taken
		});
	});
}
/** Na wyspie tubylców nie wolno niczego budować. */
var isTribal = (zone) => zoneAt(zone).island === 6;
// src/game/data/story.ts
/** Kolejność jak w opowieści. Z kilku stron tego samego rodzaju w jednym miejscu gracz dostaje zawsze pierwszą, której nie ma. */
var pages = {
	helenaBook: {
		title: "Słownik hiszpańsko-polski",
		chapter: "helena",
		kind: "helenaCase",
		zone: 5,
		text: "Wytarty słownik z walizki, którą wyrzuciło morze. Na pierwszej stronie podpis: „Helena Wrońska, Kraków”. Kto zabiera taki słownik na bezludną wyspę? Między kartkami jest dopisek: „Tomás tłumaczył na hiszpański. Mnie wystarczy przełożyć Tomása”."
	},
	tablet1: {
		title: "Tablica o Sercu",
		chapter: "islanders",
		kind: "tablet",
		site: 1,
		carved: true,
		spanish: "La montaña tiene un corazón de piedra. Mientras el corazón está en su fuego, la montaña duerme y los muertos descansan.",
		text: "Góra ma serce z kamienia. Dopóki serce leży w jej ogniu, góra śpi, a zmarli odpoczywają."
	},
	tablet2: {
		title: "Tablica o strażnikach",
		chapter: "islanders",
		kind: "tablet",
		site: 1,
		carved: true,
		spanish: "Tallamos guardianes en cada isla. Miran hacia la tierra y no hacia el mar, porque el ladrón vendrá de entre nosotros.",
		text: "Na każdej wyspie postawiliśmy strażników. Patrzą w głąb lądu, a nie na morze, bo złodziej wyjdzie spośród nas."
	},
	tablet3: {
		title: "Tablica o złodzieju",
		chapter: "islanders",
		kind: "tablet",
		site: 9,
		carved: true,
		spanish: "Un rey llevó el corazón al templo del Jaguar para mandar sobre el fuego. La montaña despertó, y nuestros muertos con ella.",
		text: "Król zabrał serce do Świątyni Jaguara, żeby rozkazywać ogniowi. Wtedy obudziła się góra, a z nią nasi zmarli."
	},
	tablet4: {
		title: "Tablica o powrocie",
		chapter: "islanders",
		kind: "tablet",
		site: 9,
		carved: true,
		spanish: "Quien devuelva el corazón debe subir al borde del cráter y dejarlo caer en el fuego. No hace falta sangre ni oro. Basta con devolverlo.",
		text: "Kto chce oddać serce, niech wejdzie na brzeg krateru i wrzuci je w ogień. Nie trzeba krwi ani złota. Wystarczy je oddać."
	},
	letter1: {
		title: "List kapitana de Luny",
		chapter: "spaniards",
		kind: "letter",
		site: 4,
		spanish: "Año 1687. Del templo del Jaguar sacamos una piedra roja que late como un corazón. La guardo en las mazmorras de San Rafael. Desde esa noche tiembla la tierra.",
		text: "Rok 1687. Ze Świątyni Jaguara wynieśliśmy czerwony kamień, który bije jak serce. Trzymam go w lochach San Rafael. Od tamtej nocy drży ziemia."
	},
	letter2: {
		title: "Ostatni list kapitana",
		chapter: "spaniards",
		kind: "letter",
		site: 4,
		behind: 0,
		spanish: "Los hombres que enterramos en mayo caminan por los pasillos. Fray Tomás pide que devuelva la piedra. He cerrado las rejas y he escondido las llaves. No la entregaré.",
		text: "Ludzie, których pochowaliśmy w maju, chodzą po korytarzach. Brat Tomás prosi, żebym oddał kamień. Zamknąłem kraty i ukryłem klucze. Nie oddam go."
	},
	friarBook: {
		title: "Słownik brata Tomása",
		chapter: "spaniards",
		kind: "friarBook",
		site: 8,
		behind: 0,
		spanish: "Vocabulario de la lengua de las islas. Los signos no son dibujos: cada uno es una palabra. Que alguien lea lo que mi capitán no quiso escuchar.",
		text: "Słownik mowy wysp. Te znaki to nie rysunki, każdy jest słowem. Niech ktoś przeczyta to, czego mój kapitan nie chciał słuchać."
	},
	report1: {
		title: "Meldunek nr 14",
		chapter: "soldiers",
		kind: "report",
		site: 3,
		text: "3 marca 1943. W lochach starego fortu znaleźliśmy czerwony kamień. Jest ciepły i nie stygnie. Profesor twierdzi, że zasili cały bunkier. Zabieramy go do laboratorium w lesie."
	},
	report2: {
		title: "Rozkaz o sejfie",
		chapter: "soldiers",
		kind: "report",
		site: 3,
		low: true,
		text: "9 maja 1943. Kamień ma leżeć w sejfie na dolnym poziomie Leśnego Bunkra. Szyfr: 16-87. Profesor wybrał go sam, bo znalazł tę datę na murze fortu. Nikt nie otwiera sejfu bez rozkazu."
	},
	report3: {
		title: "Ostatni meldunek",
		chapter: "soldiers",
		kind: "report",
		site: 6,
		text: "21 czerwca 1943. Generator zgasł, a światło w laboratorium pali się dalej. Kopral, którego pochowaliśmy we wtorek, stoi pod drzwiami i puka. Prosimy o statek. Prosimy o"
	},
	notes1: {
		title: "Notatki z gór",
		chapter: "helena",
		kind: "fieldNotes",
		zone: 18,
		text: "12 sierpnia 1978. Wstrząsy mają swoje daty: 1687, 1943 i teraz. Za każdym razem ktoś ruszał ten sam kamień. Wojskowi zamknęli go w sejfie w Leśnym Bunkrze. Próbowałam wyłamać drzwi łomem i godzinę później zatrzęsła się cała wyspa."
	},
	notes2: {
		title: "Szkic krateru",
		chapter: "helena",
		kind: "fieldNotes",
		zone: 17,
		text: "30 sierpnia 1978. Wiem już, dokąd należy kamień. Na szkicu zaznaczam ścieżkę na brzeg krateru. Szyfr do sejfu musi być w papierach z bunkra nad zatoką, wracam tam jutro. Jeśli ktoś to czyta, a góra dalej dymi, to znaczy, że mi się nie udało. Proszę dokończyć."
	},
	log1: {
		title: "Dziennik stacji",
		chapter: "helena",
		kind: "stationLog",
		zone: 17,
		text: "2 września 1978. Ludzie odpłynęli wczoraj, zostałam sama z sejsmografem. Zostawiam go włączonego. Najpierw drży ziemia, kilka godzin później leci w górę popiół, a na koniec kamienie, nawet na sąsiednie wyspy. Kto usłyszy drżenie, niech szuka dachu. Mój już się zawalił."
	},
	log2: {
		title: "Ostatni wykres",
		chapter: "helena",
		kind: "stationLog",
		zone: 17,
		text: "Taśma z sejsmografu, na niej ołówkiem: „Policzyłam wszystkie wstrząsy od 1687 roku. Góra nie wybucha ze złości. Ona szuka tego, co jej zabrano. Kiedy serce wróci do krateru, linia będzie prosta. Biorę plecak i idę po szyfr”."
	}
};
var pageIds = Object.keys(pages);
var pageHere = (kind, place, known) => pageIds.find((id) => {
	const page = pages[id];
	return page.kind === kind && (page.site !== void 0 ? page.site === place.site : place.site === null && page.zone === place.zone) && !known.includes(id);
});
/** Sejf z Sercem Góry stoi na dolnym poziomie Leśnego Bunkra, a szyfr jest w tym rozkazie. */
var HEART = {
	site: 6,
	zone: 17,
	code: "report2"
};
// src/game/journal.ts
/** Zapisuje znalezioną stronę. Rzecz z mapy zdejmuje `gather`. */
function takePage(turn, kind, zone) {
	const page = pageHere(kind, {
		site: turn.state.site,
		zone
	}, turn.state.journal);
	if (!page) return;
	const before = canTranslate(turn.state);
	turn.state.journal = [...turn.state.journal, page];
	turn.events.push({
		type: "pageFound",
		page
	});
	if (!before && canTranslate(turn.state)) turn.events.push({ type: "tabletsRead" });
}
var knows = ({ journal }, id) => journal.includes(id);
/** Oba słowniki razem: tablice da się przeczytać po polsku. */
var canTranslate = (state) => knows(state, "helenaBook") && knows(state, "friarBook");
/** Sejf otwiera tylko ten, kto zna szyfr. */
var safeProblem = (state) => knows(state, HEART.code) ? null : "needsCode";
function takeHeart(turn) {
	turn.state.heart = "carried";
	turn.events.push({ type: "heartFound" });
}
// src/game/locks.ts
/** Zapisane razem z zabranymi łupami tych lochów, z numerami, których nie ma żadna rzecz. */
var KEYS = 9100;
var HINT = 9200;
var mark = ({ state }, id) => {
	const key = insideKey(state.site);
	state.gathered[key] = [...state.gathered[key] ?? [], id];
};
/** Znaleziony klucz. Rzecz z mapy zdejmuje `gather`. */
var takeKey = (turn, lock) => {
	mark(turn, KEYS + lock);
	turn.events.push({
		type: "keyFound",
		lock
	});
};
var takeHint = (turn) => {
	mark(turn, HINT);
	turn.events.push({ type: "hintFound" });
};
// src/game/data/hazards.ts
var hazards = {
	snake: {
		name: "wąż",
		icon: "🐍",
		message: "Ukąsił cię wąż!",
		minDamage: 5,
		maxDamage: 19
	},
	spider: {
		name: "jadowity pająk",
		icon: "🕷️",
		message: "Ukąsił cię pająk!",
		minDamage: 6,
		maxDamage: 14
	},
	dartTrap: {
		name: "pułapka z zatrutymi strzałkami",
		icon: "🏹",
		message: "Pułapka! Trafiły cię strzałki.",
		minDamage: 10,
		maxDamage: 20
	},
	brokenFloor: {
		name: "zapadnięta podłoga",
		icon: "🕳️",
		message: "Podłoga się pod tobą załamała!",
		minDamage: 8,
		maxDamage: 18
	},
	mine: {
		name: "stara mina",
		icon: "💥",
		message: "Stara mina!",
		minDamage: 20,
		maxDamage: 32
	},
	vent: {
		name: "gorąca szczelina",
		icon: "♨️",
		message: "Oparzyła cię gorąca para!",
		minDamage: 8,
		maxDamage: 15
	},
	jellyfish: {
		name: "meduza",
		icon: "🪼",
		message: "Poparzyła cię meduza!",
		minDamage: 6,
		maxDamage: 12
	},
	shark: {
		name: "rekin",
		icon: "🦈",
		message: "Ugryzł cię rekin i odpłynął!",
		minDamage: 18,
		maxDamage: 28
	},
	barracuda: {
		name: "barakuda",
		icon: "🐟",
		message: "Barakuda chlasnęła cię zębami!",
		minDamage: 8,
		maxDamage: 14
	},
	moray: {
		name: "murena",
		icon: "🐍",
		message: "Murena wyskoczyła z kryjówki!",
		minDamage: 9,
		maxDamage: 15
	},
	treeSnake: {
		name: "wąż na drzewie",
		icon: "🐍",
		message: "Ukąsił cię wąż zwisający z drzewa!",
		minDamage: 6,
		maxDamage: 17
	}
};
// src/game/actions.ts
/** Czas mijający podczas chodzenia. Bez światła łatwo się we wnętrzu potknąć. */
function walk(state, minutes, running = false) {
	return takeTurn(state, {
		minutes,
		effort: running ? "run" : "walk"
	}, (turn) => {
		if (state.site !== null && !hasLight(turn.state) && chance(turn, DARK.chance * minutes)) damage(turn, randomInt(turn, DARK.minDamage, DARK.maxDamage), "dark");
	});
}
/** Czas mija także wtedy, gdy gracz stoi, pracuje albo siedzi na zakotwiczonej łodzi. Przy pracy siły nie wracają. */
function wait(state, minutes, working = false) {
	return takeTurn(state, {
		minutes,
		effort: working ? "busy" : "idle"
	}, () => {});
}
/** Bierze do ręki broń albo światło, a null opróżnia rękę. Pochodnia sama zapala się w ciemności. */
function hold(state, itemId) {
	return takeTurn(state, { underwater: itemId !== null && shooters[itemId]?.water === true }, (turn) => {
		if (itemId && items[itemId].hold === void 0) return "cantHold";
		if (itemId && state.carrying) return "handsFull";
		if (itemId && !canHold(state, itemId)) return "missingItem";
		turn.state.hand = itemId;
		turn.events.push({
			type: "held",
			itemId
		});
		burnLight(turn, 0);
		lightInDark(turn);
	});
}
/** Gracz przeszedł na inny heks. Mapa jest ciągła, więc to tylko odnotowanie, gdzie jest. */
function enterZone(state, to) {
	return takeTurn(state, { underwater: true }, (turn) => {
		const from = state.zone;
		if (state.site !== null) return "insideSite";
		if (state.sailing !== null) return "atSea";
		if (!zones[to] || to === from) return "notHere";
		turn.state.zone = to;
		turn.state.discovered[to] = true;
		turn.state.stats.distanceTraveled++;
		turn.events.push({
			type: "moved",
			from,
			to,
			firstVisit: !state.discovered[to]
		});
	});
}
var keyOf = (state, { zone }) => state.site !== null || state.dive ? placeKey(state) : zone ?? placeKey(state);
var lacks = {
	axe: "needsAxe",
	knife: "needsKnife",
	shovel: "needsShovel",
	pickaxe: "needsPickaxe",
	wrench: "needsWrench",
	pliers: "needsPliers",
	spear: "needsSpear",
	pot: "needsPot"
};
var awayFrom = {
	campfire: "needsCampfire",
	fireRing: "needsRing",
	spit: "needsSpit",
	workshop: "needsWorkshop",
	loom: "needsLoom",
	decorticator: "needsDecorticator",
	tailor: "needsTailor",
	kiln: "needsKiln",
	kitchen: "needsKitchen",
	dryer: "needsDryer",
	tripod: "needsTripod",
	oven: "needsOven",
	composter: "needsComposter",
	forge: "needsForge",
	refinery: "needsRefinery"
};
/** Zabiera jedną rzecz z mapy. Przy nieudanej próbie albo pełnym ekwipunku rzecz zostaje na miejscu. */
function gather(state, node) {
	const { work, effort, gives, min, max, chance: percent, regrowDays, roams, needs, orNeeds, spills, extra, all, leaves, key: lock, hint, page, heart } = gatherNodes[node.kind];
	return takeTurn(state, {
		work,
		effort,
		underwater: true
	}, (turn) => {
		const key = keyOf(state, node), taken = turn.state.gathered[key] ?? [];
		if (taken.includes(node.id)) return "alreadyGathered";
		if (state.swimming && !state.dive) return "swimming";
		if (state.sailing !== null && !state.dive) return "atSea";
		if (state.site !== null && !hasLight(state)) return "tooDark";
		if (state.carrying) return "handsFull";
		const tool = orNeeds && countItem(state, orNeeds) > 0 ? orNeeds : needs === "knife" && countItem(state, "knife") === 0 && countItem(state, "shellBlade") > 0 ? "shellBlade" : needs;
		if (tool && needs && countItem(state, tool) === 0 && !(needs === "pot" && (countItem(state, "bucket") > 0 || countItem(state, "canister") > 0))) return lacks[needs] ?? "missingTools";
		const helpers = Object.keys(items).filter((id) => countItem(state, id) > 0 && (items[id].gatherBonus?.quantity?.[node.kind] || percent !== void 0 && items[id].gatherBonus?.chance?.[gives[0]]));
		const tools = helpers.map((id) => items[id].gatherBonus);
		for (const id of tool && countItem(state, tool) > 0 ? [tool, ...helpers.filter((one) => one !== tool)] : helpers) useTool(turn, id === "shellBlade" ? "knife" : id, items[id].wear?.gather ?? 0);
		if (percent !== void 0) {
			const extra = tools.reduce((sum, tool) => sum + (tool?.chance?.[gives[0]] ?? 0), 0);
			if (!chance(turn, percent + extra)) return void turn.events.push({ type: "nothingFound" });
		}
		if (leaves) {
			turn.state.stores.push({
				kind: leaves,
				items: [],
				...placeFor(state, node.at)
			});
			turn.state.gathered[key] = [...taken, node.id];
			turn.events.push({ type: "girderFreed" });
			return;
		}
		if (lock !== void 0) {
			turn.state.gathered[key] = [...taken, node.id];
			return takeKey(turn, lock);
		}
		if (hint) {
			turn.state.gathered[key] = [...taken, node.id];
			return takeHint(turn);
		}
		if (page) {
			turn.state.gathered[key] = [...taken, node.id];
			return takePage(turn, node.kind, node.zone ?? state.zone);
		}
		if (heart) {
			const locked = safeProblem(state);
			if (locked) return locked;
			turn.state.gathered[key] = [...taken, node.id];
			return takeHeart(turn);
		}
		if (all) {
			for (const id of gives) if (!addItem(turn, id, 1)) return "inventoryFull";
			turn.state.gathered[key] = [...taken, node.id];
			turn.events.push(...gives.map((itemId) => ({
				type: "itemFound",
				itemId,
				quantity: 1
			})));
			return;
		}
		const itemId = gives[randomInt(turn, 0, gives.length - 1)];
		const bonus = tools.reduce((sum, tool) => sum + (tool?.quantity?.[node.kind] ?? 0), 0);
		const share = regrowDays !== void 0 && items[itemId].category === "food" ? Math.sqrt(shareOf(state)) : 1, plain = randomInt(turn, min, max), more = plain * (share - 1);
		const quantity = plain + bonus + (more > 0 ? Math.floor(more) + (chance(turn, more % 1 * 100) ? 1 : 0) : 0), returns = regrowDays && Math.max(1, Math.round(regrowDays / share));
		if (spills) {
			const spot = (id, index) => {
				const { x, y, z, turn: way } = node.lands?.(id, index) ?? {
					x: state.position?.x ?? 0,
					y: 0,
					z: state.position?.z ?? 0
				};
				return {
					site: state.site,
					x,
					y,
					z,
					...way !== void 0 && { turn: way }
				};
			};
			const more = extra ? randomInt(turn, extra.min, extra.max) : 0, nuts = node.nuts ?? [];
			for (let i = 0; i < quantity; i++) if (!layDown(turn, {
				itemId,
				...spot(itemId, i)
			}, true)) return "tooMuchLying";
			if (extra && more > 0 && !layDown(turn, {
				itemId: extra.id,
				quantity: more,
				...spot(extra.id, 0)
			}, true)) return "tooMuchLying";
			for (let i = 0; i < nuts.length; i++) if (!layDown(turn, {
				itemId: "coconut",
				...spot("coconut", i)
			}, true)) return "tooMuchLying";
			turn.state.gathered[key] = [
				...taken,
				node.id,
				...nuts.filter((id) => !taken.includes(id))
			];
			turn.events.push({
				type: "spilled",
				from: node.kind,
				items: {
					[itemId]: quantity,
					...extra && more > 0 && { [extra.id]: more },
					...nuts.length > 0 && { coconut: nuts.length }
				}
			});
			return;
		}
		if (!addItem(turn, itemId, quantity)) return "inventoryFull";
		if (extra) {
			const more = Math.min(randomInt(turn, extra.min, extra.max), bagRoom(turn.state, extra.id));
			if (more > 0 && addItem(turn, extra.id, more)) turn.events.push({
				type: "itemFound",
				itemId: extra.id,
				quantity: more
			});
		}
		if (itemId === "flashlight") turn.state.charge = LIGHT.battery;
		turn.state.gathered[key] = [...taken, node.id];
		if (roams) {
			turn.state.sprouts = turn.state.sprouts.filter((one) => one.zone !== key || one.id !== node.id);
			turn.state.regrowing.push({
				zone: key,
				id: node.id,
				day: turn.state.day + regrowDays + randomInt(turn, 0, SPROUTS.late),
				kind: node.kind
			});
		} else if (regrowDays !== void 0) turn.state.regrowing.push({
			zone: key,
			id: node.id,
			day: turn.state.day + returns
		});
		turn.events.push({
			type: "itemFound",
			itemId,
			quantity,
			...returns !== void 0 && { regrowDays: returns },
			...roams && { roams }
		});
	});
}
/** Napełnia puste naczynia i zwraca, ile porcji weszło. Z filtrem woda jest od razu czysta. */
function fillPots(turn, limit = 1e400) {
	const { state } = turn, clean = countItem(state, "waterFilter") > 0, kind = clean ? "water" : "rawWater";
	const filled = Math.min(limit, waterRoom(state), bagRoom(state, kind));
	if (filled <= 0 || !addItem(turn, kind, filled)) return 0;
	turn.events.push({
		type: "itemFound",
		itemId: kind,
		quantity: filled
	});
	if (clean) useTool(turn, "waterFilter", items.waterFilter.wear.craft);
	return filled;
}
/** Picie prosto ze zbiornika. */
function drink(state) {
	return takeTurn(state, { work: WORK.drink }, (turn) => {
		if (state.sailing !== null || state.site !== null || !hasFreshWater(state.zone)) return "noFreshWater";
		turn.events.push({
			type: "drank",
			thirst: changeStat(turn, "thirst", 40)
		});
		fillPots(turn);
	});
}
/** Gracz nadepnął na węża albo pułapkę. Każda rani tylko raz. */
function stepOn(state, hazard) {
	const { id, kind } = hazard;
	return takeTurn(state, { underwater: true }, (turn) => {
		if (state.sailing !== null && !state.dive) return "atSea";
		const key = keyOf(state, hazard), taken = state.gathered[key] ?? [];
		if (taken.includes(id)) return "alreadyGathered";
		turn.state.gathered[key] = [...taken, id];
		damage(turn, randomInt(turn, hazards[kind].minDamage, hazards[kind].maxDamage), kind);
	});
}
/** Zjada lub wypija jedną sztukę. */
function consume(state, itemId) {
	return takeTurn(state, {}, (turn) => {
		const { restores } = items[itemId];
		if (!restores) return "notFood";
		if (!removeItem(turn, itemId, 1)) return "missingItem";
		changeStat(turn, "hunger", restores.hunger ?? 0);
		changeStat(turn, "thirst", restores.thirst ?? 0);
		changeStat(turn, "health", restores.health ?? 0);
		cure(turn, items[itemId].cures ?? []);
		if (items[itemId].hearty) turn.state.hearty = Math.max(turn.state.hearty ?? 0, items[itemId].hearty);
		if (itemId === "coconut" && countItem(turn.state, "coconutCup") < 3) addItem(turn, "coconutCup", 1);
		turn.state.stats.foodEaten++;
		turn.events.push({
			type: "consumed",
			itemId
		});
	});
}
/** Wyrzuca na ziemię tyle sztuk, ile chce gracz (bez `amount` wszystkie), a z narzędzi zawsze jedno. Miejsce podaje świat, a bez niego rzecz ląduje pod nogami. Do wody wpada na zawsze. */
function drop(state, itemId, at, amount = 1e400) {
	return takeTurn(state, { underwater: true }, (turn) => {
		const quantity = items[itemId].stack > 1 ? Math.min(countItem(state, itemId), Math.max(1, Math.floor(amount))) : 1;
		if (countItem(state, itemId) > 0 && !keepsBackpack(state, itemId)) return "backpackInUse";
		const wear = turn.state.inventory.find(({ id }) => id === itemId)?.wear;
		if (quantity === 0 || !removeItem(turn, itemId, quantity)) return "missingItem";
		const lost = state.sailing !== null || state.swimming || state.dive !== null || !state.position;
		if (!lost && !layDown(turn, {
			itemId,
			site: state.site,
			x: at?.x ?? state.position.x,
			y: at?.y ?? 0,
			z: at?.z ?? state.position.z,
			quantity,
			...wear !== void 0 && { wear }
		})) return "tooMuchLying";
		turn.events.push({
			type: "itemDropped",
			itemId,
			quantity,
			...lost && { lost }
		});
	});
}
var placeFor = (state, spot) => ({
	zone: state.zone,
	turn: 0,
	x: state.position?.x ?? 0,
	z: state.position?.z ?? 0,
	...spot
});
/** Robi rzecz razem z brakującymi półproduktami. `times` to liczba powtórzeń, tylko dla materiałów. */
function craft(state, recipeId, spot, times = 1, set, feet) {
	const plan = planCraft(state, recipeId, times, set);
	return takeTurn(state, { work: plan.work }, (turn) => {
		if (!knows$1(state, recipeId)) return "unknownRecipe";
		const { station, result, count = 1, wear: spare, girders = 0, fire, upgrades } = recipes[recipeId];
		if (result.kind !== "item" && state.sailing !== null) return "atSea";
		if (result.kind !== "item" && state.site !== null) return "insideSite";
		if (result.kind !== "item" && isTribal(state.zone)) return "tribalLand";
		if (result.kind === "building" && state.buildings.filter((one) => one.id === result.id && isNear(state, one)).length >= (buildings[result.id].many ?? 1)) return "alreadyBuilt";
		const base = upgrades ? state.buildings.findIndex((one) => one.id === upgrades && isNear(state, one)) : -1;
		if (upgrades && base < 0) return awayFrom[upgrades] ?? "notHere";
		if (station && !atStation(state, station)) return awayFrom[station] ?? "needsWorkshop";
		if (!Number.isInteger(times) || times < 1 || times > (inBulk(recipeId) ? 10 : 1)) return "missingMaterials";
		if (plan.tools.length > 0) return "missingTools";
		if (plan.steps.some(({ id }) => recipes[id].sea) && !isCoastal(state.zone)) return "needsSeaWater";
		const steel = girdersNearby(state).slice(0, girders);
		if (steel.length < girders) return "needsGirders";
		if (needsList(plan.missing).length > 0) return "missingMaterials";
		for (const [id, quantity] of needsList(plan.spent)) if (!spend(turn, id, quantity)) return "missingMaterials";
		const wear = /* @__PURE__ */ new Map();
		for (const step of plan.steps) for (const tool of recipes[step.id].tools ?? []) wear.set(tool, (wear.get(tool) ?? 0) + Math.ceil(craftWear(tool, step.times) * (recipes[step.id].ease ?? 1)));
		for (const [tool, points] of wear) useTool(turn, tool, points);
		for (const { id, times: done } of plan.steps) for (const [left, quantity] of needsList(recipes[id].also ?? {})) {
			const kept = stow(turn, left, quantity * done);
			if (kept < quantity * done) handOver(turn, left, quantity * done - kept, feet);
		}
		for (const [id, quantity] of needsList(plan.spare)) {
			const kept = stow(turn, id, quantity);
			if (kept < quantity && !handOver(turn, id, quantity - kept, feet)) return "inventoryFull";
		}
		turn.state.stores = turn.state.stores.filter((_, index) => !steel.includes(index));
		if (result.kind === "building" && upgrades) {
			turn.state.buildings[base].id = result.id;
			turn.events.push({
				type: "buildingBuilt",
				buildingId: result.id,
				zone: state.zone
			});
		} else if (result.kind === "building") {
			turn.state.buildings.push({
				id: result.id,
				...placeFor(state, spot),
				...fire && {
					cold: true,
					fuel: HEARTH.start
				},
				...result.id === "well" && { water: WELL.start },
				...isTrap(result.id) && { trap: { left: traps[result.id].uses } }
			});
			turn.events.push({
				type: "buildingBuilt",
				buildingId: result.id,
				zone: state.zone
			});
		} else if (result.kind === "store") {
			if (result.id === "granary" && granaryOf(state)) return "oneGranary";
			turn.state.stores.push({
				kind: result.id,
				items: [],
				...placeFor(state, spot)
			});
			turn.events.push({
				type: "storeBuilt",
				kind: result.id
			});
		} else {
			if (!handOver(turn, result.id, count * times, feet, spare)) return "inventoryFull";
			if (result.id === "water" && spills(state, turn.state)) return "needsVessel";
			turn.events.push({
				type: "itemCrafted",
				itemId: result.id,
				quantity: count * times
			});
		}
		turn.state.stats.itemsCrafted++;
		if (!state.mastered.includes(recipeId)) turn.state.mastered.push(recipeId);
	});
}
// src/game/castaway.ts
/**
* Następny rozbitek: budzi się o świcie następnego dnia na plaży, bez niczego poza tym, z czym zaczyna każdy.
* Wyspa, budowle, pojemniki, odkryta mapa i księga receptur zostają. Kto się budzi, wybiera gracz. Rzeczy poprzednika czekają w `spot`,
* a tratwa, którą płynął, wraca tam, skąd wypłynęła.
*/
function nextCastaway(state, spot) {
	const { hearty: _hearty, ailments: _ailments, forecast: _forecast, look: _look, worn, ...kept } = state, left = [...Object.values(worn ?? {}), ...state.inventory].slice(0, stores.bundle.slots);
	return {
		...kept,
		status: "playing",
		heirs: (state.heirs ?? 0) + 1,
		day: state.day + 1,
		minute: CLOCK.dawn,
		zone: START.zone,
		site: null,
		sailing: null,
		dive: null,
		tunnel: null,
		position: null,
		hand: null,
		swimming: false,
		bitten: false,
		air: 0,
		light: 0,
		charge: 0,
		health: 100,
		hunger: 100,
		thirst: 100,
		stamina: 100,
		inventory: START.items.map((slot) => ({ ...slot })),
		stores: left.length ? [...state.stores, {
			kind: "bundle",
			items: left,
			...spot
		}] : state.stores
	};
}
var CORNER = 300 / Math.cos(Math.PI / 6);
/** Kierunki od środka do boków, w kolejności `sides`. */
var normals = sides.map((_, i) => ({
	x: Math.cos(i * Math.PI / 3),
	z: Math.sin(i * Math.PI / 3)
}));
/** Najbliższy bok i odległość do niego. Ujemna oznacza punkt poza heksem. */
function nearestSide({ x, z }) {
	let side = 0, reach = -1e400;
	normals.forEach((n, i) => {
		const r = x * n.x + z * n.z;
		if (r > reach) {
			reach = r;
			side = i;
		}
	});
	return {
		side,
		distance: 300 - reach
	};
}
// src/world/ruins.ts
var isRuin = (kind) => kind === "temple" || kind === "fort" || kind === "bunker";
/** Jak daleko od środka układu są drzwi. Tyle samo co przy wejściach do jaskiń. */
var DOOR = 4.4;
/** Na taki próg postać wchodzi i z takiego schodzi bez zatrzymania. */
var STEP$2 = .55;
var slab = (x, z, w, d, top, more = {}) => ({
	x,
	z,
	w,
	d,
	top,
	base: 0,
	gx: 0,
	gz: 0,
	stuff: "stone",
	...more
});
/** Prostokąt z krawędzi zamiast ze środka. */
var span = (x0, x1, z0, z1, top, more = {}) => slab((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, top, more);
/** Pochylnia: `y0` przy pierwszej krawędzi i `y1` przy drugiej. */
var rampZ = (x0, x1, z0, z1, y0, y1, stuff = "steps", base = 0) => span(x0, x1, z0, z1, (y0 + y1) / 2, {
	gz: (y1 - y0) / (z1 - z0),
	stuff,
	base
});
var rampX = (x0, x1, z0, z1, y0, y1, stuff = "steps", base = 0) => span(x0, x1, z0, z1, (y0 + y1) / 2, {
	gx: (y1 - y0) / (x1 - x0),
	stuff,
	base
});
/** Schodkowa piramida: 93 metry razem z placem i 22 metry wysokości. Drzwi są na samej górze. */
function temple() {
	const slabs = [];
	for (let level = 0; level < 5; level++) {
		const out = (4 - level) * 5.5;
		slabs.push(span(-11 - out, 11 + out, -8 - out, 11 + out, 3 * (level + 1), { stuff: level % 2 ? "stoneDark" : "stone" }));
	}
	slabs.push(span(-6, 6, -4, DOOR, 20), span(-4.4, 4.4, -2.6, 2.8, 22, { stuff: "stoneDark" }));
	slabs.push(rampZ(-4.5, 4.5, 11, 38.5, 15, 0));
	slabs.push(span(-13.5, 13.5, 40, 63, .35, { stuff: "stoneDark" }));
	[
		8,
		3.2,
		6.6,
		1.6,
		8,
		5
	].forEach((height, i) => slabs.push(slab(i % 2 ? 11 : -11, 43 + Math.floor(i / 2) * 8.5, 2, 2, height)));
	for (const x of [-5.2, 5.2]) slabs.push(slab(x, 39.2, 1.3, 1.3, 1.9));
	slabs.push(slab(3.5, 56, 7.5, 1.7, 1.5, { stuff: "rubble" }));
	for (const x of [-27, 27]) slabs.push(slab(x, 26, 6, 6, 6.2, { stuff: "stoneDark" }));
	return {
		slabs,
		bounds: {
			x: 0,
			z: 16.5,
			w: 66,
			d: 95
		},
		door: 15,
		loot: [
			[
				"urn",
				-30,
				-5
			],
			[
				"urn",
				24.5,
				-10
			],
			[
				"urn",
				9,
				-5.5
			]
		],
		props: []
	};
}
/** Fort: mury z chodnikiem na górze, cztery baszty i donżon wysoki na 20 metrów. Razem 82 na 80 metrów. */
function fort() {
	const wall = 8, slabs = [
		span(-8, 8, -14, DOOR, 20),
		span(-35, -8, -14, -10, wall),
		span(8, 35, -14, -10, wall),
		span(-35, -31, -10, 10, wall),
		span(-35, -31, 10, 13, 5.4),
		span(-35, -31, 25, 28, 6.4),
		span(-35, -31, 28, 52, wall),
		rampX(-41, -34, 13, 25, 0, 3, "rubble"),
		rampX(-34, -27, 13, 25, 3, 0, "rubble"),
		span(31, 35, -10, 52, wall),
		span(-35, -4, 52, 56, wall),
		span(4, 35, 52, 56, wall),
		span(-4, 4, 52, 56, 9.4, {
			base: 5.4,
			over: true,
			stuff: "stoneDark"
		}),
		rampZ(27.4, 31, 12, 26, 0, wall),
		span(27.4, 31, 26, 30, wall),
		rampZ(31, 35, 40, 49, wall, 13, "steps", wall),
		rampX(20, 29, 52, 56, wall, 13, "steps", wall),
		rampZ(31, 35, -7, 2, 13, wall, "steps", wall),
		rampX(20, 29, -14, -10, wall, 13, "steps", wall)
	];
	for (const [x, z, top] of [
		[
			-35,
			-13,
			13
		],
		[
			35,
			-13,
			13
		],
		[
			-35,
			55,
			10.5
		],
		[
			35,
			55,
			13
		]
	]) slabs.push(slab(x, z, 12, 12, top, { stuff: "stoneDark" }));
	slabs.push(span(-29, -4, 55.2, 56, 9.1, { base: wall }), span(4, 29, 55.2, 56, 9.1, { base: wall }), span(34.2, 35, -7, 40, 9.1, { base: wall }), span(-35, -34.2, 28, 49, 9.1, { base: wall }), span(-35, -34.2, -7, 10, 9.1, { base: wall }), span(-29, -8, -14, -13.2, 9.1, { base: wall }), span(8, 29, -14, -13.2, 9.1, { base: wall }));
	const inner = { stuff: "stoneDark" };
	slabs.push(span(-28, -12, 45, 46, 4.6, inner), span(-28, -27, 32, 45, 3.8, inner), span(-13, -12, 32, 36, 2.6, inner), span(-13, -12, 40, 45, 4.2, inner), span(-27, -22, 32, 33, 4.2, inner), span(-18, -13, 32, 33, 1.7, inner));
	for (const [x, z, w, d] of [
		[
			18,
			54,
			1.7,
			1.8
		],
		[
			-18,
			54,
			1.7,
			1.8
		],
		[
			33,
			5,
			1.8,
			1.7
		]
	]) slabs.push(slab(x, z, w, d, 8.65, {
		...inner,
		base: wall
	}));
	slabs.push(slab(9, 32, 2.6, 2.6, 1.1, inner), slab(16, 45, 5, 3.4, 1.3, { stuff: "rubble" }), slab(-20, 5, 4, 5, 1.6, { stuff: "rubble" }));
	return {
		slabs,
		bounds: {
			x: 0,
			z: 21,
			w: 82,
			d: 80
		},
		door: 0,
		loot: [
			[
				"barrel",
				-25,
				42
			],
			[
				"barrel",
				13,
				-11.4
			],
			[
				"chest",
				36.5,
				56.5
			]
		],
		props: [
			{
				kind: "well",
				x: 9,
				z: 32,
				y: 1.1,
				turn: 0
			},
			{
				kind: "cannon",
				x: 18,
				z: 54,
				y: 8.65,
				turn: 0
			},
			{
				kind: "cannon",
				x: -18,
				z: 54,
				y: 8.65,
				turn: 0
			},
			{
				kind: "cannon",
				x: 33,
				z: 5,
				y: 8.65,
				turn: Math.PI / 2
			}
		]
	};
}
/** Bunkier: nad ziemię wystaje tylko niska betonowa skorupa z wieżyczką, a reszta jest pod spodem. Obrys obejmuje też plac z zębami przeciw czołgom i osobny schron. */
function bunker() {
	const roof = 4.6, slabs = [
		span(-8, 8, -9, DOOR, roof),
		span(-4.5, 4.5, -7.5, -2, 6.4, { stuff: "stoneDark" }),
		slab(-10.5, -5.5, 5, 5, 8.6),
		slab(-10.5, -5.5, 6.4, 6.4, 9.3, {
			base: 8.6,
			over: true,
			stuff: "stoneDark"
		}),
		span(5, 13, DOOR, 10, 4.8),
		span(-13, -5, DOOR, 10, 4.8),
		span(-3, 3, 3, 6.2, 5, {
			base: 4.1,
			over: true,
			stuff: "stoneDark"
		}),
		rampX(8, 19, -9, -5, roof, 0),
		span(28, 38, 12, 22, 4.6),
		span(26, 40, 10, 24, 5.4, {
			base: 4.6,
			over: true,
			stuff: "stoneDark"
		}),
		span(17, 28, 12.4, 13.6, 2.2, { stuff: "stoneDark" }),
		slab(-16, 21, 5, 3, 1.4, { stuff: "rubble" }),
		slab(24, -13, 4, 6, 1.7, { stuff: "rubble" }),
		slab(-19, -2, 3, 4, 1.1, { stuff: "rubble" })
	];
	const props = [{
		kind: "gun",
		x: 9,
		z: 9,
		y: 3.2,
		turn: 0
	}, {
		kind: "gun",
		x: -9,
		z: 9,
		y: 3.2,
		turn: 0
	}];
	for (let i = 0; i < 9; i++) for (let row = 0; row < 2; row++) {
		const x = -18 + i * 4.2 + row * 2.1, z = 26 + row * 3.4;
		if (Math.abs(x) < 3) continue;
		slabs.push(slab(x, z, 1.3, 1.3, 1.2, { stuff: "stoneDark" }));
	}
	return {
		slabs,
		bounds: {
			x: 9,
			z: 4,
			w: 62,
			d: 54
		},
		door: 0,
		loot: [
			[
				"barrel",
				15.5,
				-2
			],
			[
				"crate",
				3,
				1
			],
			[
				"crate",
				10,
				7
			]
		],
		props
	};
}
/** Skały wokół wejścia do jaskini. Model jest okrągły, a to są tylko bryły, które zatrzymują. */
function mound() {
	return {
		slabs: [span(-4, 4, -3.4, DOOR, 4.2, { stuff: "rubble" })],
		bounds: {
			x: 0,
			z: .5,
			w: 8,
			d: 7.8
		},
		door: 0,
		loot: [],
		props: []
	};
}
/** Stacja badawcza: betonowy pawilon pod wulkanem. Nad tyłem lewej sali został dach, a prawą zasypał popiół, po którym też da się wejść. */
function station() {
	const wall = 3.9, inner = { stuff: "stoneDark" }, ash = { stuff: "ash" };
	/** Ściana z oknem: niski mur, a nad nim nadproże. */
	const window = (x0, x1, z0, z1) => [span(x0, x1, z0, z1, 1.1), span(x0, x1, z0, z1, wall, {
		base: 2.4,
		over: true
	})];
	return {
		slabs: [
			span(-9, 9, -6, 6, .25, inner),
			span(-9, -7, -6, -5.6, wall),
			...window(-7, -4, -6, -5.6),
			span(-4, 4.5, -6, -5.6, wall),
			span(4.5, 9, -6, -5.6, 2.2),
			span(-9, -8.6, -5.6, -1.5, wall),
			...window(-9, -8.6, -1.5, 1.5),
			span(-9, -8.6, 1.5, 3, 2.6),
			span(-9, -8.6, 3, 6, 1.4),
			span(-8.6, -5.4, 5.6, 6, 1.2),
			span(-3.2, .2, 5.6, 6, 1.5),
			span(.2, 2.6, 5.6, 6, 1.9),
			span(2.6, 4, 5.6, 6, .9),
			span(8.6, 9, -5.6, -.5, 2.6),
			span(8.6, 9, -.5, 2.5, 1.3),
			span(-.2, .2, -5.6, -1.4, wall, inner),
			span(-.2, .2, 1, 2.6, 3, inner),
			span(-.2, .2, 2.6, 5.6, 1.6, inner),
			span(-.2, .2, -1.4, 1, wall, {
				base: 2.7,
				over: true,
				...inner
			}),
			span(-9.5, .7, -6.5, 1.8, 4.25, {
				base: wall,
				over: true,
				stuff: "metal"
			}),
			rampX(1.4, 5.2, -5.4, -2.2, 2.2, .3, "metal"),
			rampZ(4.2, 9.4, 6, 10.5, 1.4, 0, "ash"),
			rampZ(4.2, 8.6, 2.4, 6, .3, 1.4, "ash"),
			rampX(-12, -9, -5, 3.4, 0, 1.1, "ash"),
			rampZ(-8, 3.5, -9, -6, 0, .9, "ash"),
			slab(-1.6, 7.4, 3, 1.7, .4, ash),
			span(14, 18, -5, -1, 2.7),
			span(13.6, 18.4, -5.4, -.6, 2.95, {
				base: 2.7,
				over: true,
				stuff: "metal"
			}),
			rampZ(13.5, 18.4, -1, 2, 1.2, 0, "ash"),
			slab(12.4, 6.5, 2.2, 1.6, .8, { stuff: "rubble" }),
			slab(6.6, -3.6, 1.1, .9, .7, { stuff: "rubble" })
		],
		bounds: {
			x: 3.4,
			z: .8,
			w: 31,
			d: 20
		},
		door: 1e400,
		gauge: {
			x: -6.6,
			z: -4.5
		},
		loot: [
			[
				"console",
				-3.2,
				-4.7
			],
			[
				"stationLog",
				-7.7,
				3.6
			],
			[
				"crate",
				-1.1,
				4.7
			],
			[
				"toolbox",
				7.6,
				-4.6
			],
			[
				"wiring",
				1.6,
				1.6
			],
			[
				"batteryBox",
				1.3,
				4.5
			],
			[
				"crate",
				7.5,
				-1.4
			],
			[
				"stationLog",
				11.6,
				-3.4
			],
			[
				"wreckPanel",
				15.6,
				4.2
			]
		],
		props: [
			{
				kind: "antenna",
				x: 11.6,
				z: .6,
				y: 0,
				turn: .3
			},
			{
				kind: "tank",
				x: -11.2,
				z: 6.6,
				y: 0,
				turn: .4
			},
			{
				kind: "sign",
				x: -7.6,
				z: 8.8,
				y: 0,
				turn: .15
			}
		]
	};
}
/** Chaty w osadzie: środek i kierunek drzwi (0 to +z, 1 to +x, 2 to -z, 3 to -x). Numery chat są w `tribe.ts`. */
var huts = [
	{
		x: 15,
		z: -8,
		way: 3
	},
	{
		x: -7,
		z: 15,
		way: 2
	},
	{
		x: 7,
		z: 15,
		way: 2
	},
	{
		x: -15,
		z: -8,
		way: 1
	},
	{
		x: -15,
		z: 0,
		way: 1
	},
	{
		x: -15,
		z: 8,
		way: 1
	},
	{
		x: 15,
		z: 8,
		way: 3
	},
	{
		x: 15,
		z: 0,
		way: 3
	}
];
/** Zagroda, w której siedzą jeńcy. */
var PEN = {
	x: -14,
	z: -21,
	half: 2.6
};
/** Miejsce na ziemi, na którym leżą dary i przeprosiny, i koniec ścieżki od bramy. */
var GIFT_STONE = {
	x: 3.4,
	z: 30
};
var waysOut = [
	[0, 1],
	[1, 0],
	[0, -1],
	[-1, 0]
];
/** Osada tubylców: osiem chat wokół ogniska, a za nimi ruiny kościoła misjonarzy. Przód jest od strony morza. */
function village() {
	const high = 2.1, bare = { bare: true };
	const hut = ({ x, z, way }, number) => {
		const [ox] = waysOut[way], chief = number === 0;
		const wall = (u0, u1, v0, v1, top = 2.5, more = {}) => ox === 0 ? span(x + u0, x + u1, z + v0, z + v1, top, {
			...bare,
			...more
		}) : span(x + v0, x + v1, z + u0, z + u1, top, {
			...bare,
			...more
		});
		const both = (u0, u1, v0, v1) => [wall(u0, u1, v0, v1), wall(-u1, -u0, v0, v1)];
		return chief ? [
			...both(2.05, 2.5, -4.35, 4.35),
			...both(.6, 2.05, 3.95, 4.35),
			...both(.6, 2.05, -4.35, -3.95),
			wall(-2.7, 2.7, -4.5, 4.5, 3.3, {
				base: high,
				over: true
			})
		] : [
			...both(2.45, 3, -2.1, 2.1),
			...both(.6, 2.1, 2.45, 3),
			...both(.6, 2.1, -3, -2.45),
			wall(-3.5, 3.5, -3.5, 3.5, 3.3, {
				base: high,
				over: true
			})
		];
	};
	const [px, pz] = [PEN.x, PEN.z], pole = { bare: true };
	return {
		slabs: [
			...huts.flatMap(hut),
			...[-1, 1].flatMap((side) => [slab(px + side * PEN.half, pz, .24, PEN.half * 2 + .24, 1.7, pole), slab(px, pz + side * PEN.half, PEN.half * 2 + .24, .24, 1.7, pole)]),
			span(-5.5, 5.5, -33, -16, .2, { stuff: "steps" }),
			span(-5.5, -1.3, -16.8, -16, 5.4),
			span(1.3, 5.5, -16.8, -16, 4),
			span(-1.3, 1.3, -16.8, -16, 5, {
				base: 3.4,
				over: true
			}),
			span(-5.5, -4.8, -21, -16.8, 4.4),
			span(-5.5, -4.8, -23.5, -21, 1.5),
			span(-5.5, -4.8, -29, -23.5, 3.6),
			span(-5.5, -4.8, -33, -29, 5),
			span(4.8, 5.5, -19, -16.8, 3.2),
			span(4.8, 5.5, -24, -19, 1),
			span(4.8, 5.5, -28, -24, 4.2),
			span(4.8, 5.5, -33, -28, 5.4),
			span(-4.8, 4.8, -33, -32.2, 6.6),
			span(-1.3, 1.3, -31.2, -30.2, 1.2, { stuff: "stoneDark" }),
			span(5.5, 9, -19.6, -16, 6.8),
			span(6.1, 8.4, -19, -16.6, 7.6, { stuff: "stoneDark" }),
			slab(7.6, -23, 3, 2.4, .9, { stuff: "rubble" }),
			slab(-7.4, -22, 2.4, 2.8, .7, { stuff: "rubble" }),
			slab(2.8, -26, 1.8, 1.4, .75, { stuff: "rubble" }),
			slab(0, 0, 1.7, 1.7, .7, bare),
			slab(-9.6, -4.1, 1.9, .5, 1.7, bare),
			slab(10.2, 4.1, .8, .8, .65, bare),
			slab(-14, 16, 3, .5, 1.8, bare),
			slab(8.4, -12.6, 1.2, 1.2, 1.1, bare),
			slab(0, -9.6, 1.1, .8, 1.1, bare),
			slab(GIFT_STONE.x, GIFT_STONE.z, 1.5, 1.1, .75, bare)
		],
		bounds: {
			x: 0,
			z: -1,
			w: 42,
			d: 66
		},
		door: 1e400,
		loot: [],
		props: [
			...huts.map(({ x, z, way }, number) => ({
				kind: number === 0 ? "chiefHut" : "hut",
				x,
				z,
				y: 0,
				turn: way * Math.PI / 2
			})),
			{
				kind: "hearth",
				x: 0,
				z: 0,
				y: 0,
				turn: 0
			},
			{
				kind: "loom",
				x: -9.6,
				z: -4.1,
				y: 0,
				turn: 0
			},
			{
				kind: "block",
				x: 10.2,
				z: 4.1,
				y: 0,
				turn: 0
			},
			{
				kind: "rack",
				x: -14,
				z: 16,
				y: 0,
				turn: 0
			},
			{
				kind: "garden",
				x: 15.2,
				z: 15.8,
				y: 0,
				turn: 0
			},
			{
				kind: "bell",
				x: 8.4,
				z: -12.6,
				y: 0,
				turn: .4
			},
			{
				kind: "cross",
				x: 0,
				z: -32,
				y: 0,
				turn: 0
			},
			{
				kind: "seat",
				x: 0,
				z: -9.6,
				y: 0,
				turn: 0
			},
			{
				kind: "pen",
				x: PEN.x,
				z: PEN.z,
				y: 0,
				turn: 0
			},
			{
				kind: "giftStone",
				...GIFT_STONE,
				y: 0,
				turn: 0
			},
			...[
				[-3.4, 21],
				[3.4, 21],
				[-5.4, -11],
				[5.4, -11]
			].map(([x, z]) => ({
				kind: "torch",
				x,
				z,
				y: 0,
				turn: 0
			}))
		]
	};
}
var shapes = {
	station: station(),
	village: village(),
	temple: temple(),
	fort: fort(),
	bunker: bunker(),
	cave: mound()
};
var ruinShape = (kind) => shapes[kind];
/** Przedsionek: tyle metrów za drzwiami da się wejść, zanim zacznie się wnętrze z własnym układem. */
var PORCH = {
	half: 1.3,
	depth: 1.6
};
/** Bryły do chodzenia. Ta, w której są drzwi, ma w nich wnękę. */
var hollow = ({ slabs, door }) => slabs.filter((o) => !o.over).flatMap((o) => {
	const x0 = o.x - o.w / 2, x1 = o.x + o.w / 2, z0 = o.z - o.d / 2, z1 = o.z + o.d / 2, back = DOOR - PORCH.depth;
	if (o.top < door + 1 || x0 > -PORCH.half || x1 < PORCH.half || z0 >= back || z1 < 4.300000000000001) return [o];
	return [
		{
			...o,
			z: (z0 + back) / 2,
			d: back - z0
		},
		{
			...o,
			x: (x0 - PORCH.half) / 2,
			w: -PORCH.half - x0,
			z: (back + z1) / 2,
			d: z1 - back
		},
		{
			...o,
			x: (x1 + PORCH.half) / 2,
			w: x1 - PORCH.half,
			z: (back + z1) / 2,
			d: z1 - back
		}
	];
});
/** Tyle metrów wokół środka obrysu grunt pod ruiną jest równy. */
var levelRadius = (kind) => {
	const { w, d } = shapes[kind].bounds;
	return Math.hypot(w, d) * .46;
};
/** Wysokość góry bryły w punkcie, w układzie ruiny. */
var slabTop = (o, x, z) => o.top + o.gx * (x - o.x) + o.gz * (z - o.z);
/** Środek układu ruiny, której obrys ma środek w danym miejscu. */
function ruinOrigin(kind, middle, turn) {
	const { x, z } = shapes[kind].bounds, sin = Math.sin(turn), cos = Math.cos(turn);
	return {
		x: middle.x - x * cos - z * sin,
		z: middle.z + x * sin - z * cos
	};
}
function createRuin(kind, site, { x: cx, z: cz }, turn, y) {
	const { bounds } = shapes[kind], sin = Math.sin(turn), cos = Math.cos(turn), firm = hollow(shapes[kind]), slabs = [...firm, ...shapes[kind].slabs.filter((o) => o.over)];
	const inside = ({ x, z }) => ({
		x: (x - cx) * cos - (z - cz) * sin,
		z: (x - cx) * sin + (z - cz) * cos
	});
	const toWorld = (x, z) => ({
		x: cx + x * cos + z * sin,
		z: cz - x * sin + z * cos
	});
	const gap = (o, p) => Math.hypot(Math.max(0, Math.abs(p.x - o.x) - o.w / 2), Math.max(0, Math.abs(p.z - o.z) - o.d / 2));
	const within = (p, pad) => {
		const q = inside(p);
		return Math.abs(q.x - bounds.x) < bounds.w / 2 + pad && Math.abs(q.z - bounds.z) < bounds.d / 2 + pad;
	};
	return {
		guards: firm.filter((o) => o.top > .5).flatMap((o) => {
			const cols = Math.ceil(o.w / 5), rows = Math.ceil(o.d / 5), radius = Math.hypot(o.w / cols, o.d / rows) / 2;
			return Array.from({ length: cols * rows }, (_, i) => ({
				...toWorld(o.x - o.w / 2 + (i % cols + .5) * (o.w / cols), o.z - o.d / 2 + (Math.floor(i / cols) + .5) * (o.d / rows)),
				radius
			}));
		}),
		kind,
		site,
		x: cx,
		z: cz,
		y,
		turn,
		within,
		toWorld,
		topAt(p) {
			const q = inside(p);
			let best = -1e400;
			for (const o of firm) if (Math.abs(q.x - o.x) <= o.w / 2 && Math.abs(q.z - o.z) <= o.d / 2) best = Math.max(best, slabTop(o, q.x, q.z));
			return best > 0 ? y + best : null;
		},
		distance(p) {
			const q = inside(p);
			return firm.reduce((best, o) => Math.min(best, gap(o, q)), 1e400);
		},
		push(p, body, footing) {
			let q = inside(p);
			for (let round = 0; round < 3; round++) {
				let moved = false;
				for (const o of firm) {
					const near = {
						x: Math.min(o.x + o.w / 2, Math.max(o.x - o.w / 2, q.x)),
						z: Math.min(o.z + o.d / 2, Math.max(o.z - o.d / 2, q.z))
					};
					if (y + slabTop(o, near.x, near.z) <= footing + STEP$2) continue;
					const dx = q.x - near.x, dz = q.z - near.z, d = Math.hypot(dx, dz);
					if (d >= body) continue;
					moved = true;
					if (d > 1e-6) q = {
						x: near.x + dx / d * body,
						z: near.z + dz / d * body
					};
					else {
						const right = o.w / 2 - (q.x - o.x), left = o.w / 2 + (q.x - o.x), front = o.d / 2 - (q.z - o.z), back = o.d / 2 + (q.z - o.z), least = Math.min(right, left, front, back);
						q = least === right ? {
							x: q.x + right + body,
							z: q.z
						} : least === left ? {
							x: q.x - left - body,
							z: q.z
						} : least === front ? {
							x: q.x,
							z: q.z + front + body
						} : {
							x: q.x,
							z: q.z - back - body
						};
					}
				}
				if (!moved) break;
			}
			return toWorld(q.x, q.z);
		},
		covers(p) {
			const q = inside(p);
			return slabs.some((o) => o.over && gap(o, q) === 0);
		},
		solid(x, height, z) {
			if (!within({
				x,
				z
			}, 1)) return false;
			const q = inside({
				x,
				z
			}), up = height - y;
			return slabs.some((o) => up > o.base - .2 && up < slabTop(o, q.x, q.z) + .25 && gap(o, q) < .35);
		}
	};
}
/** Miejsce sejsmografu w stacji badawczej. */
var gaugeOf = ({ kind, toWorld }) => {
	const { gauge } = shapes[kind];
	return gauge ? toWorld(gauge.x, gauge.z) : null;
};
/** Miejsce w układzie osady: `along` w stronę morza, `side` w bok. */
var inVillage = ({ x, z, turn }, p) => {
	const dx = p.x - x, dz = p.z - z;
	return {
		along: dx * Math.sin(turn) + dz * Math.cos(turn),
		side: dx * Math.cos(turn) - dz * Math.sin(turn)
	};
};
/** Ścieżka z bramy osady do morza. Nic na niej nie rośnie. */
var onPath = (ruin, p) => {
	const { along, side } = inVillage(ruin, p);
	return ruin.kind === "village" && Math.abs(side) < 2.4 && along > 20 && along < 90;
};
/** Miejsce na ziemi tuż przed ruiną. */
var inFrontOf = ({ kind, toWorld }) => {
	const { x, z, d } = shapes[kind].bounds;
	return toWorld(x, z + d / 2 + 6);
};
/** Czy z jednej wysokości można przejść na drugą: w górę na próg albo po schodach, w dół najwyżej ze stopnia. */
var climbable = (from, to, distance) => to - from <= STEP$2 + distance * 1.1 && from - to <= STEP$2 + distance * 1.1;
// src/world/noise.ts
function createNoise(seed) {
	const lattice = (ix, iz) => nextRandom((seed ^ Math.imul(ix, 668265261) ^ Math.imul(iz, 374761393)) >>> 0).value * 2 - 1;
	return (x, z) => {
		const ix = Math.floor(x), iz = Math.floor(z);
		const u = fade(x - ix), v = fade(z - iz);
		return lerp(lerp(lattice(ix, iz), lattice(ix + 1, iz), u), lerp(lattice(ix, iz + 1), lattice(ix + 1, iz + 1), u), v);
	};
}
var lerp = (a, b, t) => a + (b - a) * t;
var fade = (t) => t * t * (3 - 2 * t);
/** Płynne przejście 0-1 między dwoma progami. Działa też, gdy `from` jest większe od `to`. */
function smoothstep(from, to, value) {
	return fade(Math.min(1, Math.max(0, (value - from) / (to - from))));
}
// src/world/field.ts
var CELL = 3.2;
/** Tak głęboko można wejść do wody. */
var WADE_DEPTH = -.75;
/** Tyle metrów w głąb każdego z sąsiednich heksów sięga przejście jednego terenu w drugi. */
var BLEND = 40;
/** Promień wejścia razem ze ścianami. Drzwi są na jego obwodzie. */
var ENTRANCE = 4.4;
/** Opis heksu z mapy świata: każdy ma własny kształt wynikający z seeda gry. */
function fieldOptions(seed, zone) {
	return {
		zone,
		seed: seed + zone * 1009,
		biome: zoneAt(zone).biome,
		seaSides: sides.map((_, side) => side).filter((side) => neighborOf(zone, side) === null),
		wrecked: zone === 0,
		sites: sites.flatMap((site, id) => site.zone === zone ? [id] : []),
		freshWater: hasFreshWater(zone),
		rich: zoneAt(zone).rich
	};
}
/** Jeziorko ze słodką wodą. */
var POND = {
	radius: 17,
	level: 4
};
/** Stożek wulkanu: promień podnóża i krawędzi krateru, wysokość i jezioro lawy. */
var VOLCANO = {
	foot: 205,
	rim: 31,
	height: 62,
	lava: 13,
	level: 47
};
/** Dalej od środka heksu niż tyle metrów jego terenu już nie widać. */
var REACH$1 = CORNER + BLEND * 1.3;
var COAST = 210;
/** Teren jednego heksu. W środku liczymy względem jego środka, a na zewnątrz podajemy współrzędne świata. */
function createField(options) {
	const { seed, seaSides, wrecked } = options;
	const broad = createNoise(seed), fine = createNoise(seed + 11), grove = createNoise(seed + 22);
	const sea = seaSides.map((i) => normals[i]);
	const shoreAt = (x, z) => {
		if (sea.length === 0) return 999;
		const softness = 45;
		const sum = sea.reduce((total, n) => total + Math.exp(-(COAST - x * n.x - z * n.z) / softness), 0);
		return -45 * Math.log(sum) + broad(x / 75, z / 75) * 26 + fine(x / 24, z / 24) * 5;
	};
	const first = createRng(seed + 33)() * Math.PI * 2;
	const spot = (turn, distance, inland) => {
		for (let i = 0; i < 60; i++) {
			const angle = first + turn + (i % 2 ? -1 : 1) * i * .06, r = distance * (1 - i * .008);
			const p = {
				x: Math.cos(angle) * r,
				z: Math.sin(angle) * r
			};
			if (shoreAt(p.x, p.z) > inland && [hill, stoneRing].every((o) => !o || Math.hypot(o.x - p.x, o.z - p.z) > 105)) return p;
		}
		return {
			x: 0,
			z: 0
		};
	};
	let hill = null, stoneRing = null;
	const cone = options.biome === "volcano" ? {
		x: 0,
		z: 0
	} : null;
	hill = cone ? {
		x: Math.cos(first) * VOLCANO.rim,
		z: Math.sin(first) * VOLCANO.rim
	} : spot(0, 165, 70);
	stoneRing = spot(2.1, 175, 60);
	const pond = options.freshWater ? spot(4.2, 120, 70) : null;
	const top = hill, circle = stoneRing, { biome } = options, peak = biome === "mountains" ? {
		high: 46,
		wide: 4300
	} : cone ? {
		high: 0,
		wide: 1
	} : {
		high: 25,
		wide: 1500
	};
	const wild = (x, z) => {
		const shore = shoreAt(x, z);
		if (shore <= 0) return Math.max(-9, shore * .075);
		let y = 2.2 * smoothstep(0, 45, shore);
		y += (fine(x / 17, z / 17) * .45 + .3) * smoothstep(18, 45, shore);
		if (biome === "swamp") {
			const pool = broad(x / 31 + 3, z / 31) + fine(x / 14, z / 14) * .25;
			y = lerp(y, 1 + fine(x / 17, z / 17) * .35, smoothstep(30, 70, shore));
			y = lerp(y, -.38, smoothstep(.12, .3, pool) * smoothstep(40, 70, shore));
		} else if (biome === "savanna") y += (broad(x / 120 + 5, z / 120) + .7) * 2 * smoothstep(45, 140, shore);
		else {
			y += (broad(x / 95 + 5, z / 95) + .7) * 5.5 * smoothstep(45, 140, shore);
			y += broad(x / 33 + 9, z / 33) * 1.5 * smoothstep(45, 90, shore);
		}
		if (biome === "hills") y += (broad(x / 52 + 21, z / 52) + .8) * 7 * smoothstep(35, 110, shore);
		if (biome === "mountains") y += (1 - Math.abs(broad(x / 74 + 31, z / 74))) ** 2 * 24 * smoothstep(35, 130, shore) * (pond ? smoothstep(POND.radius + 8, POND.radius + 75, Math.hypot(x - pond.x, z - pond.z)) : 1);
		if (biome === "glowwood") y += Math.max(0, broad(x / 26 + 13, z / 26)) * 4.5 * smoothstep(35, 80, shore);
		y += peak.high * Math.exp(-((x - top.x) ** 2 + (z - top.z) ** 2) / peak.wide) * (1 + fine(x / 9, z / 9) * .09);
		if (cone) {
			const d = Math.hypot(x, z) * (1 + broad(x / 60 + 2, z / 60) * .07);
			y += VOLCANO.height * (1 - smoothstep(VOLCANO.rim - 34, VOLCANO.foot, d)) * smoothstep(5, 60, shore) * (1 + fine(x / 21, z / 21) * .05);
			y = lerp(VOLCANO.level - 1.5, y, smoothstep(9, VOLCANO.rim, Math.hypot(x, z)));
		}
		y = lerp(5, y, smoothstep(16, 34, Math.hypot(x - circle.x, z - circle.z)));
		if (pond) {
			const d = Math.hypot(x - pond.x, z - pond.z) + fine(x / 11, z / 11) * 1.5;
			y = lerp(POND.level + .3, y, smoothstep(POND.radius + 5, POND.radius + 26, d)) - 1.1 * smoothstep(POND.radius + 1, POND.radius - 7, d);
		}
		return y;
	};
	const entrances = [], places = createRng(seed + 44);
	for (const site of options.sites) {
		if (isRuin(siteAt(site).kind)) continue;
		for (let attempt = 0; attempt < 4e3; attempt++) {
			const p = {
				x: (places() * 2 - 1) * 300,
				z: (places() * 2 - 1) * 300
			}, y = wild(p.x, p.z), ease = attempt < 3e3 ? 1 : .6;
			const far = (o, distance) => !o || Math.hypot(o.x - p.x, o.z - p.z) > distance * ease;
			if (nearestSide(p).distance < 45 || shoreAt(p.x, p.z) < 42 || !far(hill, 75) || !far(stoneRing, 55) || !far(pond, 60) || !entrances.every((o) => far(o, 130))) continue;
			entrances.push({
				...p,
				y,
				site,
				turn: Math.atan2(-p.x, -p.z)
			});
			break;
		}
	}
	const grounds = [];
	for (const site of options.sites) {
		const { kind } = siteAt(site);
		if (!isRuin(kind)) continue;
		const { bounds } = ruinShape(kind), level = levelRadius(kind), half = Math.max(bounds.w, bounds.d) / 2;
		let best = {
			x: 0,
			z: 0
		}, score = -1e400;
		for (let attempt = 0; attempt < 900; attempt++) {
			const p = {
				x: (places() * 2 - 1) * 300,
				z: (places() * 2 - 1) * 300
			}, away = (o, distance) => o ? Math.hypot(o.x - p.x, o.z - p.z) - distance : 1e400;
			const room = Math.min(nearestSide(p).distance - half - 12, away(hill, half + 45), away(stoneRing, half + 28), away(pond, half + POND.radius + 26));
			const spare = Math.min(room, room > score ? shoreAt(p.x, p.z) - half - 22 : -1e400);
			if (spare > score) {
				score = spare;
				best = p;
			}
			if (score > 12) break;
		}
		grounds.push({
			...best,
			y: Math.max(2.2, wild(best.x, best.z)),
			level,
			turn: Math.atan2(-best.x, -best.z),
			site
		});
	}
	const post = [];
	const outpost = cone ? "station" : options.zone === 19 ? "village" : null;
	if (outpost === "village") {
		const draw = createRng(seed + 57), half = levelRadius("village");
		let best = null, score = -1e400;
		for (let attempt = 0; attempt < 1500; attempt++) {
			const p = {
				x: (draw() * 2 - 1) * 300,
				z: (draw() * 2 - 1) * 300
			}, shore = shoreAt(p.x, p.z);
			const clear = Math.min(nearestSide(p).distance - half - 6, shore - half - 6, half + 26 - shore, ...[
				...entrances,
				stoneRing,
				hill,
				...pond ? [pond] : []
			].map((o) => Math.hypot(o.x - p.x, o.z - p.z) - half - 22), ...grounds.map((o) => Math.hypot(o.x - p.x, o.z - p.z) - o.level - half - 10));
			if (clear > score) {
				score = clear;
				best = p;
			}
			if (score > 8) break;
		}
		if (best) {
			const { x, z } = best, down = (dx, dz) => shoreAt(x - dx, z - dz) - shoreAt(x + dx, z + dz);
			post.push({
				x,
				z,
				y: Math.max(2.4, wild(x, z)),
				turn: Math.atan2(down(30, 0), down(0, 30))
			});
		}
	}
	if (cone) {
		const draw = createRng(seed + 55), half = levelRadius("station");
		let best = null, score = -1e400;
		for (let attempt = 0; attempt < 600; attempt++) {
			const angle = draw() * Math.PI * 2, away = VOLCANO.foot - 25 + draw() * 90, p = {
				x: Math.cos(angle) * away,
				z: Math.sin(angle) * away
			};
			const clear = Math.min(nearestSide(p).distance - half - 10, shoreAt(p.x, p.z) - half - 14, ...[
				...entrances,
				stoneRing,
				...pond ? [pond] : []
			].map((o) => Math.hypot(o.x - p.x, o.z - p.z) - half - 40), ...grounds.map((o) => Math.hypot(o.x - p.x, o.z - p.z) - half - o.level - 34));
			if (clear > score) {
				score = clear;
				best = p;
			}
			if (score > 10) break;
		}
		if (best) post.push({
			...best,
			y: Math.max(2.4, wild(best.x, best.z)),
			turn: Math.atan2(best.x, best.z)
		});
	}
	const shape = (x, z) => {
		const y = entrances.reduce((y, o) => lerp(o.y, y, smoothstep(10, 26, Math.hypot(x - o.x, z - o.z))), wild(x, z));
		const flat = grounds.reduce((y, o) => lerp(o.y, y, smoothstep(o.level, o.level + 32, Math.hypot(x - o.x, z - o.z))), y);
		return post.reduce((y, o) => {
			const r = levelRadius(outpost);
			return lerp(o.y, y, smoothstep(r, r + 26, Math.hypot(x - o.x, z - o.z)));
		}, flat);
	};
	/** Pierwszy punkt w podanej odległości od brzegu, licząc od środka w stronę morza. */
	const towardsSea = (angle, shore) => {
		const dir = {
			x: Math.cos(angle),
			z: Math.sin(angle)
		};
		let d = 0;
		while (d < 280 && shoreAt(dir.x * d, dir.z * d) > shore) d += 1;
		return {
			x: dir.x * d,
			z: dir.z * d
		};
	};
	const out = seaSides.reduce((sum, i) => ({
		x: sum.x + normals[i].x,
		z: sum.z + normals[i].z
	}), {
		x: 0,
		z: 0
	});
	const west = Math.atan2(out.z, out.x);
	const center = zoneCenter(options.zone), world = (p) => ({
		x: p.x + center.x,
		z: p.z + center.z
	});
	const ruins = grounds.map((o) => {
		const { kind } = siteAt(o.site);
		return createRuin(kind, o.site, ruinOrigin(kind, world(o), o.turn), o.turn, o.y);
	});
	return {
		...options,
		center,
		ruins,
		stations: post.map((o) => createRuin(outpost, -1, ruinOrigin(outpost, world(o), o.turn), o.turn, o.y)),
		mounds: entrances.map((o) => createRuin(siteAt(o.site).kind, o.site, world(o), o.turn, o.y)),
		shapeAt: (x, z) => shape(x - center.x, z - center.z),
		shoreAt: (x, z) => shoreAt(x - center.x, z - center.z),
		groveAt: (x, z) => grove((x - center.x) / 36, (z - center.z) / 36) * .75 + grove((x - center.x) / 13 + 7, (z - center.z) / 13) * .25,
		hill: world(hill),
		stoneRing: world(stoneRing),
		lava: cone && {
			...world(cone),
			radius: VOLCANO.lava,
			level: VOLCANO.level
		},
		pond: pond && world(pond),
		entrances: [...entrances.map((o) => ({
			...world(o),
			site: o.site,
			turn: o.turn
		})), ...ruins.map(({ x, z, site, turn }) => ({
			x,
			z,
			site,
			turn
		}))],
		start: ruins[0] ? inFrontOf(ruins[0]) : world(wrecked ? towardsSea(west, 20) : {
			x: 0,
			z: 0
		}),
		wreck: wrecked ? world(towardsSea(west + .07, 5)) : null,
		cape: seaSides.length > 0 ? world(towardsSea(west - (seaSides.length - 1) * .5, 22)) : null
	};
}
/** Jak głęboko w heksie leży punkt, licząc od najbliższego boku. Na zewnątrz ujemne. */
var depthInZone = (zone, p) => {
	const { x, z } = zoneCenter(zone);
	return nearestSide({
		x: p.x - x,
		z: p.z - z
	}).distance;
};
/** Wszystkie wyspy naraz. */
function createLand(seed) {
	const fields = zones.map((_, zone) => createField(fieldOptions(seed, zone)));
	const chunks = /* @__PURE__ */ new Map(), row = 31;
	const shares = [];
	/** Heksy, których teren widać w punkcie, z udziałami. Tablica jest wspólna, więc trzeba ją zużyć przed następnym wywołaniem. */
	const blend = (x, z) => {
		shares.length = 0;
		let sum = 0;
		for (const field of fields) {
			const dx = x - field.center.x, dz = z - field.center.z;
			if (dx * dx + dz * dz > REACH$1 * REACH$1) continue;
			const weight = smoothstep(-40, BLEND, nearestSide({
				x: dx,
				z: dz
			}).distance);
			if (weight <= 0) continue;
			if (weight >= 1) {
				shares.length = 0;
				shares.push({
					field,
					weight
				});
				return shares;
			}
			sum += weight;
			shares.push({
				field,
				weight
			});
		}
		for (const share of shares) share.weight /= sum;
		return shares;
	};
	const mixed = (x, z, pick, away) => {
		const found = blend(x, z);
		if (found.length === 0) return away;
		let total = 0;
		for (const { field, weight } of found) total += pick(field) * weight;
		return total;
	};
	/** Na pełnym morzu liczy się tylko odległość od najbliższej wyspy. */
	const offshore = (x, z) => -Math.max(130, Math.min(...fields.map(({ center }) => Math.hypot(center.x - x, center.z - z))) - 210);
	const shapeAt = (x, z) => mixed(x, z, (field) => field.shapeAt(x, z), -9);
	const heightsOf = (cx, cz) => {
		const key = (cx + 500) * 1e3 + cz + 500, known = chunks.get(key);
		if (known) return known;
		const heights = /* @__PURE__ */ new Float32Array(961);
		for (let j = 0; j < row; j++) for (let i = 0; i < row; i++) heights[j * row + i] = shapeAt((cx * 30 + i) * CELL, (cz * 30 + j) * CELL);
		chunks.set(key, heights);
		return heights;
	};
	const heightAt = (x, z) => {
		const u = x / CELL, v = z / CELL, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j;
		const cx = Math.floor(i / 30), cz = Math.floor(j / 30), heights = heightsOf(cx, cz), at = (j - cz * 30) * row + i - cx * 30;
		const a = heights[at], b = heights[at + 1], c = heights[at + row], d = heights[at + row + 1];
		if ((i + j & 1) === 0) return s >= t ? a + (b - a) * s + (d - b) * t : a + (d - c) * s + (c - a) * t;
		return s + t <= 1 ? a + (b - a) * s + (c - a) * t : d + (c - d) * (1 - s) + (b - d) * (1 - t);
	};
	const shoreAt = (x, z) => {
		return blend(x, z).length === 0 ? offshore(x, z) : mixed(x, z, (field) => field.shoreAt(x, z), 0);
	};
	const landing = (from) => {
		for (let r = 0; r < 400; r += 2) for (let i = 0, count = Math.max(1, Math.round(r / 2)); i < count; i++) {
			const angle = i / count * Math.PI * 2, p = {
				x: from.x + Math.cos(angle) * r,
				z: from.z + Math.sin(angle) * r
			}, shore = shoreAt(p.x, p.z);
			if (shore > 10 && shore < 16 && heightAt(p.x, p.z) > .4) return p;
		}
		return fields[zoneUnder(from)].center;
	};
	return {
		place: "land",
		seed,
		fields,
		blend,
		shapeAt,
		heightsOf,
		heightAt,
		shoreAt,
		landing,
		slopeAt: (x, z) => Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) / 2,
		groveAt: (x, z) => mixed(x, z, (field) => field.groveAt(x, z), 0),
		start: fields.find((field) => field.wrecked).start,
		entrances: fields.flatMap((field) => field.entrances),
		ruins: fields.flatMap((field) => field.ruins),
		mounds: fields.flatMap((field) => field.mounds),
		stations: fields.flatMap((field) => field.stations),
		margin: () => 1e400,
		inset: 0,
		keep: (p) => p,
		solid: () => false
	};
}
// src/game/data/hulks.ts
/** Płótno i silniki zostają na swoich wyspach (Fortów i Bunkrów), więc tu ich nie ma. Kolejność i łupy ustalają numery rzeczy zapisane w grze, więc na danym heksie nowe dopisuj na końcu. */
var hulks = [
	{
		name: "Rozbity samolot",
		kind: "plane",
		zone: 3,
		loot: [
			"shipBox",
			"suitcase",
			"suitcase",
			"suitcase",
			"crate",
			"batteryBox"
		],
		spare: ["wreckRadio", "batteryBox"]
	},
	{
		name: "Kontener",
		kind: "container",
		zone: 2,
		loot: ["shipBox", "suitcase"]
	},
	{
		name: "Kontener",
		kind: "container",
		zone: 4,
		loot: ["shipBox", "shipBox"]
	},
	{
		name: "Wrak kutra",
		kind: "ship",
		zone: 5,
		loot: [
			"shipBox",
			"shipBox",
			"barrel",
			"barrel",
			"crate"
		],
		spare: ["batteryBox"]
	},
	{
		name: "Wrak frachtowca",
		kind: "freighter",
		zone: 8,
		loot: [
			"shipBox",
			"shipBox",
			"barrel",
			"crate",
			"barrel"
		],
		girders: 2,
		spare: ["mastPart", "wreckEngine"]
	},
	{
		name: "Rozbity samolot",
		kind: "plane",
		zone: 9,
		loot: [
			"suitcase",
			"suitcase",
			"crate",
			"crate",
			"shipBox",
			"batteryBox"
		],
		spare: ["wreckRadio", "wreckEngine"]
	},
	{
		name: "Kontener",
		kind: "container",
		zone: 13,
		loot: ["shipBox", "barrel"],
		girders: 1,
		spare: ["mastPart"]
	},
	{
		name: "Kontener",
		kind: "container",
		zone: 14,
		loot: ["crate", "shipBox"],
		girders: 1,
		spare: ["mastPart"]
	},
	{
		name: "Wrak kutra",
		kind: "ship",
		zone: 16,
		loot: [
			"shipBox",
			"barrel",
			"barrel",
			"crate"
		],
		girders: 1,
		spare: ["mastPart", "batteryBox"]
	},
	{
		name: "Kontener",
		kind: "container",
		zone: 16,
		loot: ["shipBox", "suitcase"],
		spare: ["mastPart"]
	},
	{
		name: "Kontener",
		kind: "container",
		zone: 20,
		loot: ["shipBox", "barrel"],
		girders: 1
	},
	{
		name: "Rozbity samolot",
		kind: "plane",
		zone: 22,
		loot: [
			"suitcase",
			"suitcase",
			"crate",
			"shipBox"
		],
		spare: ["wreckRadio", "batteryBox"]
	}
];
var isHulk = (kind) => kind === "plane" || kind === "ship" || kind === "freighter" || kind === "container";
/** Statki leżą przy samej wodzie i widać je z daleka. */
var isStranded = (kind) => kind === "ship" || kind === "freighter";
// src/world/boughs.ts
/** Tyle metrów od środka pnia zwisa liana, przy skali 1. */
var VINE_ARM = 1.7;
// src/world/hulks.ts
var at$1 = (x, z) => ({
	x,
	z
});
var along = (from, to, count, radius) => Array.from({ length: count }, (_, i) => ({
	x: from + (to - from) * i / (count - 1),
	z: 0,
	radius
}));
var hulkShapes = {
	plane: {
		hull: [
			...along(-6.5, 2.2, 5, 1.35),
			{
				x: -1.2,
				z: 2.6,
				radius: .8
			},
			{
				x: -1.2,
				z: 4.2,
				radius: .8
			},
			{
				x: 7.4,
				z: 1.2,
				radius: 1.1
			},
			{
				x: 9.3,
				z: 1.9,
				radius: .9
			}
		],
		spots: [
			at$1(5.2, -2.4),
			at$1(3.4, -3.2),
			at$1(1.6, -3.4),
			at$1(-.2, -3.4),
			at$1(-2, -3.4),
			at$1(-3.8, -3.4)
		],
		salvage: {
			toolbox: [at$1(-3.4, 2.8)],
			fuelCan: [at$1(-3.4, 4.6)],
			wiring: [at$1(-9.4, .4)],
			console: [at$1(-5.2, 2.8), at$1(-6.9, 2.8)],
			wreckRadio: [at$1(-8.7, 2.2)],
			scrapPile: [
				at$1(1.4, 3.2),
				at$1(3.2, 3.4),
				at$1(5, 3.6),
				at$1(1.4, 5.1),
				at$1(3.2, 5.3)
			],
			plating: [
				at$1(5, 5.5),
				at$1(6.9, 4.4),
				at$1(8.7, 4.6)
			]
		},
		trail: [
			12.5,
			16,
			19.5,
			23
		].map((x) => ({
			x,
			z: 2,
			radius: 2.4
		})),
		room: 14
	},
	ship: {
		hull: along(-10, 7.8, 8, 2.5).map((o, i) => i === 0 ? {
			...o,
			radius: 1.6
		} : o),
		spots: [
			at$1(-2.4, 4.6),
			at$1(-.4, 4.6),
			at$1(1.6, 4.4),
			at$1(3.2, 4.4),
			at$1(-1.4, 6.4)
		],
		salvage: {
			toolbox: [at$1(.8, 6.4)],
			wiring: [at$1(3, 6.4), at$1(4.7, 6.4)],
			console: [at$1(5, 4.5)],
			wreckPanel: [at$1(9.8, 6)],
			wreckEngine: [at$1(11, 2)],
			scrapPile: [
				at$1(-4.8, 4.4),
				at$1(-6.5, 4.3),
				at$1(-8.2, 4),
				at$1(-4.8, 6.2),
				at$1(-6.5, 6.1),
				at$1(-8.2, 5.8)
			],
			plating: [
				at$1(-10, 3.6),
				at$1(-10, 5.4),
				at$1(-11.8, 3.2)
			],
			fuelCan: [
				at$1(6.9, 4.4),
				at$1(8.1, 4.4),
				at$1(7.5, 5.7)
			]
		},
		room: 16
	},
	freighter: {
		hull: [
			{
				x: -16,
				z: 0,
				radius: 1.8
			},
			...along(-13.5, -4.6, 5, 3.3),
			{
				x: 0,
				z: -.4,
				radius: 1.7
			},
			...along(5, 12.5, 4, 3.3)
		],
		spots: [
			at$1(-1.6, 4.4),
			at$1(.6, 3.8),
			at$1(-.6, 6.2),
			at$1(2.4, 5.2),
			at$1(1.4, 7)
		],
		salvage: {
			toolbox: [at$1(4.6, 5.4)],
			wiring: [at$1(4.6, 7.2), at$1(6.4, 7.2)],
			console: [at$1(6.6, 5.4)],
			wreckPanel: [at$1(8.8, 5.6)],
			wreckEngine: [at$1(16.8, 1.6)],
			scrapPile: [
				at$1(-4.4, 5.4),
				at$1(-6.2, 5.4),
				at$1(-8, 5.4),
				at$1(-4.4, 7.2),
				at$1(-6.2, 7.2),
				at$1(-8, 7.2)
			],
			plating: [
				at$1(-10.4, 5.2),
				at$1(-12.4, 5),
				at$1(-14.4, 4.4)
			],
			fuelCan: [
				at$1(10.8, 5.2),
				at$1(12, 5.2),
				at$1(11.4, 6.5)
			]
		},
		room: 21
	},
	container: {
		hull: along(-1.95, 1.95, 3, 1.35),
		spots: [at$1(4.7, .4), at$1(5.6, -1.8)],
		salvage: {
			toolbox: [at$1(4.6, 2.7)],
			scrapPile: [
				at$1(-1.8, 2.8),
				at$1(0, 2.9),
				at$1(1.8, 2.8)
			],
			plating: [at$1(-1.8, -2.9), at$1(0, -2.9)],
			fuelCan: [at$1(1.7, -2.8)],
			wiring: [at$1(3.4, -3.4)],
			wreckPanel: [at$1(-4.5, 0)]
		},
		room: 9
	}
};
/** Punkt z układu wraku na mapie. Tak samo obraca się jego model. */
var fromHulk = ({ x, z, turn }, p) => ({
	x: x + p.x * Math.cos(turn) + p.z * Math.sin(turn),
	z: z - p.x * Math.sin(turn) + p.z * Math.cos(turn)
});
// src/world/fieldItems.ts
/** Te rzeczy da się podnieść, więc wrak nie może ich przykryć. */
var solidNodes = /* @__PURE__ */ new Set([
	"driftwood",
	"shell",
	"stone",
	"coconut",
	"fish",
	"leafPlant",
	"berryBush",
	"vine",
	"chest"
]);
/** Tyle numerów ma na swoje rzeczy każdy heks. */
var PER_ZONE = 2e4;
/** Numer rzeczy na mapie świata z numeru w jej heksie, zapisywanego w `gathered`, i z powrotem. */
var worldId = (zone, id) => zone * PER_ZONE + id;
var zoneOf = (id) => Math.floor(id / PER_ZONE);
var idInZone = (id) => id % PER_ZONE;
var flora = {
	beach: {
		trees: 1,
		palms: 1,
		bushes: 1,
		grass: 1,
		rocks: 1
	},
	jungle: {
		trees: 1,
		palms: 1,
		bushes: 1,
		grass: 1,
		rocks: 1
	},
	savanna: {
		trees: .08,
		palms: .45,
		bushes: .5,
		grass: 1.1,
		rocks: .7,
		own: {
			kind: "acacia",
			count: 170,
			gap: 9,
			radius: .35,
			scale: [2, 3.1],
			shore: 40
		}
	},
	swamp: {
		trees: .24,
		palms: .4,
		bushes: .8,
		grass: .8,
		rocks: .4,
		own: {
			kind: "mangrove",
			count: 620,
			gap: 4.6,
			radius: .5,
			scale: [2, 3.3],
			shore: 24
		}
	},
	hills: {
		trees: .3,
		palms: .8,
		bushes: .5,
		grass: 1.1,
		rocks: .9,
		own: {
			kind: "pine",
			count: 150,
			gap: 5.5,
			radius: .35,
			scale: [2, 3.2],
			shore: 55
		}
	},
	mountains: {
		trees: .14,
		palms: .6,
		bushes: .35,
		grass: .55,
		rocks: 1.9,
		own: {
			kind: "pine",
			count: 520,
			gap: 4.6,
			radius: .35,
			scale: [1.9, 3.4],
			shore: 30,
			below: 27
		}
	},
	volcano: {
		trees: .13,
		palms: .7,
		bushes: .25,
		grass: .3,
		rocks: 1.8,
		own: {
			kind: "deadTree",
			count: 170,
			gap: 6,
			radius: .3,
			scale: [1.8, 2.9],
			shore: 40,
			below: 30
		}
	},
	glowwood: {
		trees: .16,
		palms: .6,
		bushes: .7,
		grass: .8,
		rocks: .5,
		own: {
			kind: "giantMushroom",
			count: 430,
			gap: 5.2,
			radius: .5,
			scale: [1.4, 3.3],
			shore: 26
		}
	}
};
/** Rozstawia wszystko, co stoi na heksie. Numery rzeczy są stałe dla danego seeda. */
function scatterField(land, zone) {
	const field = {
		...land.fields[zone],
		heightAt: land.heightAt,
		shoreAt: land.shoreAt,
		groveAt: land.groveAt
	}, { center } = field;
	const rng = createRng(field.seed * 7919 + 3);
	const items = [];
	const size = 6, buckets = /* @__PURE__ */ new Map();
	const near = (p, reach) => {
		const found = [], r = Math.ceil(reach / size), cx = Math.floor(p.x / size), cz = Math.floor(p.z / size);
		for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const o of buckets.get(`${cx + i},${cz + j}`) ?? []) if (Math.hypot(o.x - p.x, o.z - p.z) < reach) found.push(o);
		return found;
	};
	const add = (kind, p, scale, radius, y = field.heightAt(p.x, p.z)) => {
		const item = {
			id: worldId(zone, items.length),
			kind,
			x: p.x,
			z: p.z,
			y,
			scale,
			turn: rng() * Math.PI * 2,
			tint: rng(),
			radius: radius * scale
		};
		items.push(item);
		const key = `${Math.floor(p.x / size)},${Math.floor(p.z / size)}`;
		buckets.set(key, [...buckets.get(key) ?? [], item]);
	};
	const ring = (center, distance, count, gap, kind, scale, radius) => {
		for (let i = 0; i < count; i++) {
			const angle = gap + i / count * (Math.PI * 2 - .9);
			add(kind, {
				x: center.x + Math.cos(angle) * distance,
				z: center.z + Math.sin(angle) * distance
			}, scale * (.8 + rng() * .4), radius);
		}
	};
	const lush = biomes[field.biome].lush, plants = flora[field.biome];
	if (field.lava) add("lava", field.lava, 1, field.lava.radius + 3, field.lava.level);
	if (field.wreck) {
		add("wreck", field.wreck, 2.6, 0);
		const { x, z } = field.wreck, inland = (dx, dz) => field.shoreAt(x + dx, z + dz) - field.shoreAt(x - dx, z - dz);
		items.at(-1).turn = Math.atan2(inland(4, 0), inland(0, 4)) + .55;
	}
	for (const { site, turn, ...p } of field.entrances) {
		add(siteAt(site).kind, p, 1, ENTRANCE);
		Object.assign(items.at(-1), {
			site,
			turn
		});
	}
	for (const ruin of field.ruins) for (const [kind, x, z] of ruinShape(ruin.kind).loot) {
		const p = ruin.toWorld(x, z);
		add(kind, p, 1, kind === "chest" ? .7 : .5, ruin.topAt(p) ?? field.heightAt(p.x, p.z));
	}
	const structures = [...field.ruins, ...field.stations];
	for (const { x, z, y, turn, kind } of field.stations) {
		add(kind, {
			x,
			z
		}, 1, 0, y);
		items.at(-1).turn = turn;
		if (kind === "village") {
			add("villageFire", {
				x,
				z
			}, 1, 0, y);
			items.at(-1).turn = turn;
		}
	}
	ring(field.stoneRing, 11, 11, .8, "spire", 2.4, .9);
	if (field.cape) ring(field.cape, 8, 7, .2, "spire", 1.9, .9);
	for (const p of [
		field.stoneRing,
		field.cape,
		field.hill
	]) if (p) add("chest", p, 1, .7);
	if (field.pond) for (let i = 0; i < 26; i++) {
		const angle = i / 26 * Math.PI * 2;
		add("water", {
			x: field.pond.x + Math.cos(angle) * (POND.radius - .5),
			z: field.pond.z + Math.sin(angle) * (POND.radius - .5)
		}, 1, 0, POND.level);
	}
	const insideHex = (p, margin) => nearestSide({
		x: p.x - center.x,
		z: p.z - center.z
	}).distance >= margin;
	const far = (p, from, distance) => !from || Math.hypot(p.x - from.x, p.z - from.z) > distance;
	/** W ruinach rosną tylko trawa, krzaki i kwiaty. */
	const clear = (p, wild) => far(p, field.wreck && field.start, 5) && far(p, field.wreck, 9) && far(p, field.pond, POND.radius + 2) && structures.every((o) => !onPath(o, p) && (!o.within(p, 3) || wild && o.distance(p) > .4 && o.kind !== "village")) && field.entrances.every((o) => far(p, o, 9.5));
	const open = (p) => far(p, field.stoneRing, 16) && far(p, field.hill, 9) && far(p, field.cape, 12);
	const shore = (p) => field.shoreAt(p.x, p.z);
	const grove = (p) => field.groveAt(p.x, p.z);
	/** Na bagnach drobne rzeczy leżą tylko tam, gdzie jest sucho, a na wulkanie nic nie leży w kraterze. */
	const dry = (p) => (field.biome !== "swamp" || shore(p) < 24 || field.heightAt(p.x, p.z) > .3) && far(p, field.lava, 36);
	const place = (kind, { count, gap, apart = 0, radius, scale, y, fits }) => {
		let placed = 0;
		for (let attempt = 0; attempt < Math.max(count * 40, 24e3) && placed < count; attempt++) {
			const p = {
				x: center.x + (rng() * 2 - 1) * CORNER,
				z: center.z + (rng() * 2 - 1) * CORNER
			};
			if (!insideHex(p, 1) || !(kind === "mangrove" || dry(p)) || !clear(p, kind === "grass" || kind === "bush" || kind === "flowers") || !fits(p) || near(p, gap).length > 0 || apart > 0 && near(p, apart).some((o) => o.kind === kind)) continue;
			add(kind, p, scale[0] + rng() * (scale[1] - scale[0]), radius, y);
			placed++;
		}
	};
	place("rock", {
		count: 170 * plants.rocks,
		gap: 5,
		radius: .75,
		scale: [1.2, 3.6],
		fits: (p) => open(p) && shore(p) > -4 && grove(p) < .15
	});
	place("spire", {
		count: 40,
		gap: 9,
		radius: .9,
		scale: [1.6, 3],
		fits: (p) => open(p) && shore(p) > 60 && grove(p) < -.3
	});
	if (plants.own) {
		const { kind, shore: from, below = 1e400, ...rest } = plants.own;
		place(kind, {
			...rest,
			fits: (p) => open(p) && shore(p) > from && field.heightAt(p.x, p.z) < below && (grove(p) > -.25 || rng() < .3)
		});
	}
	const food = field.rich === "food", hardwood = field.rich === "hardwood";
	const by = (p, reach, ...kinds) => near(p, reach).some((o) => kinds.includes(o.kind));
	if (!lush) {
		place("palm", {
			count: 620 * plants.palms,
			gap: 4.2,
			radius: .35,
			scale: [1.8, 2.7],
			fits: (p) => open(p) && shore(p) > 14 && shore(p) < 170 && (grove(p) > .08 || rng() < .06)
		});
		place("tree", {
			count: 560 * plants.trees,
			gap: 4.4,
			radius: .4,
			scale: [1.9, 3],
			fits: (p) => open(p) && shore(p) > 110 && (grove(p) > 0 || rng() < .05)
		});
		place("driftwood", {
			count: 6,
			gap: 1.4,
			apart: 12,
			radius: 0,
			scale: [.9, 1.4],
			fits: (p) => shore(p) > 1 && shore(p) < 16
		});
		place("shell", {
			count: 60,
			gap: 2,
			radius: 0,
			scale: [.9, 1.4],
			fits: (p) => shore(p) > -3 && shore(p) < 14
		});
		place("stone", {
			count: 45,
			gap: 2,
			radius: 0,
			scale: [.9, 1.3],
			fits: (p) => shore(p) > 20 && by(p, 9, "rock", "spire")
		});
		place("coconut", {
			count: food ? 10 : 7,
			gap: 1.4,
			apart: food ? 22 : 35,
			radius: 0,
			scale: [1.3, 1.6],
			fits: (p) => shore(p) < 60 && by(p, 4.5, "palm")
		});
		place("fish", {
			count: food ? 5 : 4,
			gap: 1.4,
			apart: food ? 40 : 60,
			radius: 0,
			scale: [1, 1.3],
			y: 0,
			fits: (p) => shore(p) < -4 && shore(p) > -7.5
		});
		place("leafPlant", {
			count: 5,
			gap: 1.4,
			apart: 14,
			radius: 0,
			scale: [1, 1.4],
			fits: (p) => open(p) && shore(p) > 60 && grove(p) > 0
		});
		place("bush", {
			count: 520 * plants.bushes,
			gap: 2.6,
			radius: 0,
			scale: [1, 2.2],
			fits: (p) => open(p) && shore(p) > 30 && grove(p) > -.1
		});
		place("grass", {
			count: 9e3 * plants.grass,
			gap: 1,
			radius: 0,
			scale: field.biome === "savanna" ? [1.3, 2.5] : [.9, 1.7],
			fits: (p) => shore(p) > 24 + rng() * 25
		});
	} else {
		if (hardwood) place("mahogany", {
			count: 46,
			gap: 6,
			apart: 22,
			radius: .55,
			scale: [2.6, 3.6],
			fits: (p) => open(p) && shore(p) > 28
		});
		place("tree", {
			count: 1450 * plants.trees,
			gap: 4,
			radius: .4,
			scale: [2.2, 3.9],
			fits: (p) => open(p) && shore(p) > 22 && (grove(p) > -.22 || rng() < .12)
		});
		place("palm", {
			count: 130 * plants.palms,
			gap: 4.2,
			radius: .35,
			scale: [1.8, 2.7],
			fits: (p) => open(p) && (shore(p) < 45 ? shore(p) > 12 : !far(p, field.pond, 42))
		});
		place("berryBush", {
			count: 8,
			gap: 1.4,
			apart: 55,
			radius: 0,
			scale: [1.2, 1.6],
			fits: (p) => open(p) && shore(p) > 30
		});
		place("leafPlant", {
			count: 14,
			gap: 1.4,
			apart: 20,
			radius: 0,
			scale: [1.1, 1.7],
			fits: (p) => open(p) && shore(p) > 25
		});
		place("vine", {
			count: 10,
			gap: 1.4,
			apart: 20,
			radius: 0,
			scale: [1, 1.2],
			fits: (p) => by(p, 4, "tree") && shore(p) > 30
		});
		place("stone", {
			count: 40,
			gap: 2,
			radius: 0,
			scale: [.9, 1.3],
			fits: (p) => shore(p) > 20 && by(p, 9, "rock", "spire")
		});
		place("snake", {
			count: 8,
			gap: 1.6,
			apart: 14,
			radius: 0,
			scale: [1, 1.3],
			fits: (p) => by(p, 4, "berryBush") && insideHex(p, 25)
		});
		place("snake", {
			count: 18,
			gap: 1.6,
			apart: 30,
			radius: 0,
			scale: [1, 1.3],
			fits: (p) => open(p) && shore(p) > 30 && insideHex(p, 25)
		});
		place("bush", {
			count: 1500 * plants.bushes,
			gap: 2.2,
			radius: 0,
			scale: [1.1, 2.7],
			fits: (p) => open(p) && shore(p) > 22 && grove(p) > -.35
		});
		place("flowers", {
			count: 500,
			gap: 1.5,
			radius: 0,
			scale: [1, 1.7],
			fits: (p) => shore(p) > 25 && grove(p) < 0
		});
		place("grass", {
			count: 8e3 * plants.grass,
			gap: 1,
			radius: 0,
			scale: [1, 2],
			fits: (p) => shore(p) > 18 + rng() * 15
		});
	}
	for (const vine of items) {
		const tree = vine.kind === "vine" ? hostOf(vine, near(vine, 5)) : null;
		if (!tree) continue;
		const away = Math.hypot(vine.x - tree.x, vine.z - tree.z), arm = VINE_ARM * vine.scale;
		vine.turn = Math.atan2(vine.x - tree.x, vine.z - tree.z);
		vine.x = tree.x + (vine.x - tree.x) / away * arm;
		vine.z = tree.z + (vine.z - tree.z) / away * arm;
		vine.y = field.heightAt(vine.x, vine.z);
	}
	const lots = createRng(field.seed * 31 + 17), laid = [], wrecked = [];
	for (const { kind, loot } of hulks.filter((hulk) => hulk.zone === zone)) {
		const { hull, spots, trail = [] } = hulkShapes[kind], inland = kind === "plane", stranded = isStranded(kind);
		const free = (p, room) => !near(p, room + 3.5).some((o) => (o.radius > 0 || solidNodes.has(o.kind) || o.kind === "snake" || o.kind === "water") && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + room);
		for (let attempt = 0; attempt < 3e4; attempt++) {
			const p = {
				x: center.x + (lots() * 2 - 1) * CORNER,
				z: center.z + (lots() * 2 - 1) * CORNER,
				turn: lots() * Math.PI * 2
			}, sea = shore(p);
			if (!insideHex(p, 16) || (inland ? sea < 40 : stranded ? sea < -1 || sea > 7 : sea < 7 || sea > 26)) continue;
			if (stranded) p.turn = Math.atan2(shore({
				x: p.x + 2,
				z: p.z
			}) - shore({
				x: p.x - 2,
				z: p.z
			}), shore({
				x: p.x,
				z: p.z + 2
			}) - shore({
				x: p.x,
				z: p.z - 2
			}));
			if (!far(p, field.start, 60) || !far(p, field.wreck, 60) || !far(p, field.pond, POND.radius + 16) || !far(p, field.stoneRing, 30) || !far(p, field.hill, 30) || !far(p, field.cape, 24) || structures.some((o) => o.within(p, 16)) || !field.entrances.every((o) => far(p, o, 24)) || !laid.every((o) => far(p, o, 60))) continue;
			const y = field.heightAt(p.x, p.z), at = (o) => fromHulk(p, o), level = (o, step) => Math.abs(field.heightAt(o.x, o.z) - y) < step;
			if (!hull.every((o) => level(at(o), stranded ? 1.9 : .8) && free(at(o), o.radius + 1)) || !spots.every((o) => {
				const spot = at(o);
				return level(spot, 1.9) && shore(spot) > 1.5 && field.heightAt(spot.x, spot.z) > .36 && free(spot, 2.2);
			})) continue;
			if (!trail.every((o) => level(at(o), 1.6) && free(at(o), o.radius))) continue;
			laid.push(p);
			wrecked.push({
				kind,
				at: p
			});
			add(kind, p, 1, 0, stranded ? Math.min(y, .3) - .35 : y);
			items.at(-1).turn = p.turn;
			for (const o of hull) add("hull", at(o), 1, o.radius);
			loot.forEach((one, i) => add(one, at(spots[i]), 1, one === "sailRoll" || one === "suitcase" ? 0 : .5));
			break;
		}
	}
	const loose = createRng(field.seed * 53 + 29);
	const litter = (kind, count, apart, spot, fits = (_) => true, radius = 0) => {
		for (let attempt = 0, placed = 0; attempt < 6e3 && placed < count; attempt++) {
			const p = spot();
			if (!insideHex(p, 2) || !(kind === "reedBed" || dry(p)) || wrecked.some((o) => !far(p, o.at, hulkShapes[o.kind].room)) || !clear(p, false) || shore(p) < (kind === "reedBed" ? 3 : 9) || !fits(p) || near(p, 1.6 + radius).some((o) => o.kind !== "grass" && o.kind !== "flowers") || near(p, 4).some((o) => o.radius > 0 && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + .9 + radius) || near(p, apart).some((o) => o.kind === kind)) continue;
			add(kind, p, .9 + loose() * .35, radius);
			placed++;
		}
	};
	const { start } = field;
	if (start) for (const [kind, count] of [
		["stickPile", 3],
		["fiberPlant", 4],
		["stone", 6]
	]) litter(kind, count, 5, () => {
		const angle = loose() * Math.PI * 2, away = 8 + loose() * 34;
		return {
			x: start.x + Math.cos(angle) * away,
			z: start.z + Math.sin(angle) * away
		};
	});
	const anywhere = () => ({
		x: center.x + (loose() * 2 - 1) * CORNER,
		z: center.z + (loose() * 2 - 1) * CORNER
	});
	litter("stickPile", 16, 20, anywhere);
	litter("fiberPlant", 18, 18, anywhere);
	const wild = lush, wet = (p) => field.heightAt(p.x, p.z) > .25 && (shore(p) < 14 || !far(p, field.pond, POND.radius + 9));
	litter("bambooClump", wild ? 12 : 4, 20, anywhere, (p) => shore(p) > 24, .55);
	litter("reedBed", wild ? 9 : 6, 14, anywhere, wet);
	litter("fallenLog", wild ? 8 : 5, 30, anywhere, (p) => shore(p) > 24 && by(p, 9, "tree", "palm"), .5);
	litter("resinStump", wild ? 6 : 2, 40, anywhere, (p) => shore(p) > 40, .35);
	litter("clayPit", wild ? 8 : 4, 30, anywhere, (p) => shore(p) > 16 && (!far(p, field.pond, POND.radius + 45) || shore(p) < 80));
	litter("boulder", wild ? 7 : 9, 26, anywhere, (p) => shore(p) > 20, .6);
	if (wild) litter("bananaPlant", 3, 60, anywhere, (p) => shore(p) > 24, .35);
	if (wild) litter("mangoTree", 3, 60, anywhere, (p) => shore(p) > 24, .4);
	litter("pineapplePlant", wild ? 2 : 3, 50, anywhere, (p) => shore(p) > 18);
	litter("wildPotato", wild ? 4 : 2, 45, anywhere, (p) => shore(p) > 20);
	litter("wildCorn", wild ? 2 : 4, 45, anywhere, (p) => shore(p) > 24);
	if (field.biome === "volcano") {
		const high = (p) => field.heightAt(p.x, p.z) > 14;
		litter("obsidianRock", 8, 24, anywhere, high, .7);
		litter("vent", 26, 13, anywhere, high);
	}
	if (field.biome === "mountains") litter("oreVein", 10, 26, anywhere, (p) => field.heightAt(p.x, p.z) > 12, .7);
	if (field.biome === "glowwood") litter("glowcap", 14, 20, anywhere, (p) => shore(p) > 30);
	const salvage = createRng(field.seed * 71 + 11);
	const beside = (rng, kind, at, one, radius) => {
		const { hull } = hulkShapes[kind];
		for (let attempt = 0; attempt < 900; attempt++) {
			const side = hull[Math.floor(rng() * hull.length)], angle = rng() * Math.PI * 2, away = side.radius + 1 + rng() * (attempt < 300 ? 2 : 6);
			const p = fromHulk(at, {
				x: side.x + Math.cos(angle) * away,
				z: side.z + Math.sin(angle) * away
			});
			if (!insideHex(p, 3) || shore(p) < 1.5 || field.heightAt(p.x, p.z) < .36 || near(p, 5).some((o) => o.kind !== "grass" && o.kind !== "flowers" && !isHulk(o.kind) && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + radius + 1.3)) continue;
			return add(one, p, 1, radius);
		}
	};
	for (const { kind, at } of wrecked) {
		const { salvage: places } = hulkShapes[kind], [scrap, plates] = SALVAGE[kind], used = /* @__PURE__ */ new Map();
		const parts = [
			"toolbox",
			...Array(scrap).fill("scrapPile"),
			...Array(plates).fill("plating"),
			...Array(FUEL[kind]).fill("fuelCan"),
			...ELECTRIC[kind]
		];
		if (isStranded(kind) && zoneAt(zone).island !== 0) parts.push("wreckEngine");
		for (const one of parts) {
			const n = used.get(one) ?? 0, radius = one === "wreckEngine" ? .5 : 0, own = places[one]?.[n], p = own && fromHulk(at, own);
			used.set(one, n + 1);
			if (p && insideHex(p, 3) && shore(p) > 1.2 && field.heightAt(p.x, p.z) > .3 && !near(p, 5).some((o) => o.radius > 0 && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + radius + .6)) add(one, p, 1, radius);
			else beside(salvage, kind, at, one, radius);
		}
	}
	const steel = createRng(field.seed * 73 + 5);
	for (const { kind, at } of wrecked) {
		const { girders = 0 } = hulks.find((hulk) => hulk.zone === zone && hulk.kind === kind) ?? {};
		for (let i = 0; i < girders; i++) beside(steel, kind, at, "mastPart", .8);
	}
	const sea = createRng(field.seed * 79 + 41), late = (kind, count, apart, radius, room, fits) => {
		for (let attempt = 0, placed = 0; attempt < 2e4 && placed < count; attempt++) {
			const p = {
				x: center.x + (sea() * 2 - 1) * CORNER,
				z: center.z + (sea() * 2 - 1) * CORNER
			};
			if (!insideHex(p, 3) || !fits(p) || !clear(p, false) || wrecked.some((o) => !far(p, o.at, hulkShapes[o.kind].room)) || near(p, room + 4).some((o) => o.kind !== "grass" && o.kind !== "flowers" && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + room) || near(p, apart).some((o) => o.kind === kind)) continue;
			add(kind, p, 1, radius);
			placed++;
		}
	};
	const flat = (p) => [
		[1, 0],
		[-1, 0],
		[0, 1],
		[0, -1]
	].every(([x, z]) => Math.abs(field.heightAt(p.x + x, p.z + z) - field.heightAt(p.x, p.z)) < .35);
	if (zoneAt(zone).oil) late("oilSeep", 4, 30, 0, 3.4, (p) => open(p) && shore(p) > 24 && dry(p) && flat(p));
	const ashore = (p) => shore(p) > 1.5 && shore(p) < 12 && field.heightAt(p.x, p.z) > .3;
	if (zone % 3 === 2) late("fuelDrum", 1, 0, .45, 1.8, ashore);
	else late("washedCan", 1, 0, 0, 1.4, ashore);
	const facing = (p) => Math.atan2(shore({
		x: p.x + 4,
		z: p.z
	}) - shore({
		x: p.x - 4,
		z: p.z
	}), shore({
		x: p.x,
		z: p.z + 4
	}) - shore({
		x: p.x,
		z: p.z - 4
	}));
	const { statues } = zoneAt(zone), roomy = (p) => far(p, field.start, 40) && open(p) && dry(p) && flat(p);
	if (statues === "tiki") {
		late("tiki", 1, 0, 1, 2.6, (p) => roomy(p) && shore(p) > 26 && shore(p) < 75);
		const last = items.at(-1);
		if (last.kind === "tiki") last.turn = facing(last);
	}
	if (statues === "moai") for (let attempt = 0; attempt < 2e4; attempt++) {
		const p = {
			x: center.x + (sea() * 2 - 1) * CORNER,
			z: center.z + (sea() * 2 - 1) * CORNER
		}, turn = facing(p), spots = [
			-2,
			-1,
			0,
			1,
			2
		].map((i) => ({
			x: p.x + Math.cos(turn) * i * 4.6,
			z: p.z - Math.sin(turn) * i * 4.6
		}));
		if (!spots.every((o) => insideHex(o, 6) && shore(o) > 14 && shore(o) < 60 && roomy(o) && clear(o, false) && Math.abs(field.heightAt(o.x, o.z) - field.heightAt(p.x, p.z)) < 1 && !near(o, 6).some((one) => one.kind !== "grass" && one.kind !== "flowers" && one.kind !== "bush" && Math.hypot(one.x - o.x, one.z - o.z) < one.radius + 1.9))) continue;
		for (const o of spots) {
			add("moai", o, .95 + sea() * .4, .85);
			items.at(-1).turn = turn + (sea() - .5) * .16;
		}
		break;
	}
	for (const { kind, zone: home } of Object.values(pages)) if (home === zone && kind !== "stationLog") late(kind, 1, 0, kind === "fieldNotes" ? .9 : .4, 2.4, kind === "helenaCase" ? ashore : (p) => roomy(p) && shore(p) > 24 && shore(p) < 90);
	for (const ruin of field.stations) {
		const lay = (kind, p, radius) => {
			add(kind, p, 1, radius, ruin.topAt(p) ?? field.heightAt(p.x, p.z));
			items.at(-1).turn = ruin.turn;
		};
		for (const [kind, x, z] of ruinShape(ruin.kind).loot) lay(kind, ruin.toWorld(x, z), kind === "locker" || kind === "crate" ? .45 : 0);
		const gauge = gaugeOf(ruin);
		if (gauge) lay("seismograph", gauge, .45);
	}
	if (wild) {
		const trees = items.filter((o) => o.kind === "tree" && insideHex(o, 25)), hung = [];
		for (let tries = 0; tries < 400 && hung.length < TREE_SNAKES && trees.length; tries++) {
			const tree = trees[Math.floor(rng() * trees.length)], turn = rng() * Math.PI * 2, scale = 1 + rng() * .2, arm = VINE_ARM * scale;
			const p = {
				x: tree.x + Math.sin(turn) * arm,
				z: tree.z + Math.cos(turn) * arm
			};
			if (hung.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 45) || !dry(p) || near(p, 6).some((o) => o !== tree && (o.kind === "vine" || o.site !== void 0 || o.radius > 0 && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + 1.2))) continue;
			add("treeSnake", p, scale, 0);
			items.at(-1).turn = turn;
			hung.push(p);
		}
	}
	const more = createRng(field.seed * 101 + 17);
	for (const { kind, at } of wrecked) for (const one of hulks.find((hulk) => hulk.zone === zone && hulk.kind === kind)?.spare ?? []) beside(more, kind, at, one, one === "mastPart" ? .8 : one === "wreckEngine" ? .5 : 0);
	const ship = items.find(({ kind }) => kind === "wreck");
	if (ship) for (const [along, radius] of WRECK_HULL) add("hull", {
		x: ship.x + Math.sin(ship.turn) * along,
		z: ship.z + Math.cos(ship.turn) * along
	}, 1, radius);
	late("agavePlant", AGAVE[field.biome] ?? 0, 24, .3, 1.2, (p) => open(p) && shore(p) > 16 && dry(p));
	for (let i = 0; ship && i < 24; i++) {
		const angle = ship.turn + (i % 2 ? -1 : 1) * i * .13, away = 7.5 + i % 3, p = {
			x: ship.x + Math.sin(angle) * away,
			z: ship.z + Math.cos(angle) * away
		};
		if (!dry(p) || near(p, 1.4).length) continue;
		add("oldSack", p, 1, 0);
		break;
	}
	const [herb, clumps] = HERBS[field.biome] ?? ["aloePlant", 0];
	late(herb, clumps, 30, .15, 1, (p) => (herb === "guacoPlant" || open(p)) && shore(p) > 16 && dry(p));
	for (const { kind, at } of wrecked) if (kind !== "container") beside(more, kind, at, "firstAidBox", .3);
	for (const { kind, at } of wrecked) if (kind !== "container") beside(more, kind, at, "compassCase", .2);
	if (ship) for (const [kind, side] of [["compassCase", 1], ["mapCase", -1]]) for (let i = 0; i < 40; i++) {
		const angle = ship.turn + side * (.55 + i * .07), away = 7 + i % 4, p = {
			x: ship.x + Math.sin(angle) * away,
			z: ship.z + Math.cos(angle) * away
		};
		if (!dry(p) || near(p, 1.4).length) continue;
		add(kind, p, 1, 0);
		break;
	}
	if (ship) {
		const palms = items.filter(({ kind }) => kind === "palm").map((palm) => ({
			palm,
			away: Math.hypot(palm.x - ship.x, palm.z - ship.z)
		})).filter(({ away }) => away > 9).sort((a, b) => a.away - b.away);
		let left = WINDFALL;
		for (let i = 0; i < palms.length && left > 0; i += 2) {
			const { palm } = palms[i], angle = rng() * Math.PI * 2, p = {
				x: palm.x + Math.sin(angle) * (palm.radius + 1.5),
				z: palm.z + Math.cos(angle) * (palm.radius + 1.5)
			};
			if (!dry(p) || near(p, 1.4).length) continue;
			add("coconut", p, 1.4, 0);
			left--;
		}
	}
	return items;
}
/** Tyle kokosów leży na początku gry pod palmami przy statku. */
var WINDFALL = 10;
/** Ile kęp aloesu i guako jest na heksie. */
var HERBS = {
	beach: ["aloePlant", 4],
	savanna: ["aloePlant", 4],
	hills: ["aloePlant", 4],
	jungle: ["guacoPlant", 5],
	swamp: ["guacoPlant", 4]
};
/** Ile kęp agawy jest na heksie. */
var AGAVE = {
	savanna: 7,
	beach: 4,
	hills: 3,
	mountains: 3
};
/** Tyle węży zwisa z drzew na jednym heksie dżungli. */
var TREE_SNAKES = 7;
var ELECTRIC = {
	plane: [
		"wiring",
		"console",
		"console",
		"wreckRadio"
	],
	ship: [
		"wiring",
		"wiring",
		"console",
		"wreckPanel"
	],
	freighter: [
		"wiring",
		"wiring",
		"console",
		"wreckPanel"
	],
	container: ["wiring", "wreckPanel"]
};
var FUEL = {
	plane: 1,
	ship: 3,
	freighter: 3,
	container: 1
};
/** Ile złomu i blach leży przy wraku. */
var SALVAGE = {
	plane: [5, 3],
	ship: [6, 3],
	freighter: [6, 3],
	container: [3, 2]
};
/** Kadłub statku ze startu: odległość od środka w stronę dziobu i promień. */
var WRECK_HULL = [
	[-5, 1.4],
	[-2.8, 2.1],
	[0, 2.3],
	[2.8, 2.1],
	[5, 1.4]
];
/** Drzewo, z którego zwisa liana. */
function hostOf(vine, among) {
	let best = null, distance = 5;
	for (const o of among) {
		const d = o.kind === "tree" ? Math.hypot(o.x - vine.x, o.z - vine.z) : 1e400;
		if (d < distance) {
			distance = d;
			best = o;
		}
	}
	return best;
}
// src/world/tower.ts
/** Wysokość podestu nad ziemią, pół jego szerokości i miejsce, do którego można podejść przy barierce. */
var TOWER = {
	deck: 3.76,
	half: 1.15,
	rail: .8,
	ladder: 1.62,
	reach: 1.5
};
var local$1 = (one, p) => {
	const dx = p.x - one.x, dz = p.z - one.z, sin = Math.sin(one.turn), cos = Math.cos(one.turn);
	return {
		along: dx * sin + dz * cos,
		aside: dx * cos - dz * sin
	};
};
var at = (one, along, aside) => ({
	x: one.x + Math.sin(one.turn) * along + Math.cos(one.turn) * aside,
	z: one.z + Math.cos(one.turn) * along - Math.sin(one.turn) * aside
});
/** Wieża, na której stoi postać. */
var towerUnder = (towers, p) => p.level ? towers.find((one) => {
	const { along, aside } = local$1(one, p);
	return Math.max(Math.abs(along), Math.abs(aside)) <= TOWER.half;
}) ?? null : null;
/** Barierka zatrzymuje każdego, więc z podestu schodzi się tylko drabiną. */
function onDeck(one, p) {
	const { along, aside } = local$1(one, p), keep = (v) => Math.max(-TOWER.rail, Math.min(TOWER.rail, v));
	return {
		...at(one, keep(along), keep(aside)),
		level: 1
	};
}
archipelago.center;
archipelago.islands;
// src/world/pier.ts
/** Długość odcinka, szerokość i wysokość pokładu nad wodą, w metrach. */
var PIER = {
	span: 3,
	wide: 2,
	deck: .5
};
var HALF = PIER.span / 2;
/** Tyle schodka pokonuje się bez skoku. */
var STEP$1 = .55;
var local = (one, p) => {
	const dx = p.x - one.x, dz = p.z - one.z, sin = Math.sin(one.turn), cos = Math.cos(one.turn);
	return {
		along: dx * sin + dz * cos,
		aside: dx * cos - dz * sin
	};
};
/** Odcinek, na którym leży punkt. `pad` poszerza go albo zwęża. */
var pierUnder = (piers, p, pad = 0) => piers.find((one) => {
	const { along, aside } = local(one, p);
	return Math.abs(along) <= HALF + Math.max(0, pad) && Math.abs(aside) <= PIER.wide / 2 + pad;
}) ?? null;
/** Czy z jednego punktu da się przejść do drugiego. Z pokładu nie da się spaść przypadkiem, ale można zeskoczyć, a wysokim skokiem na niego wejść. */
function crossesPier(piers, from, to, heightAt, lift) {
	const a = pierUnder(piers, from), b = pierUnder(piers, to);
	if (!a && !b) return null;
	if (a && b) return true;
	const high = heightAt(a ? to : from);
	return Math.abs(PIER.deck - high) < STEP$1 || (a ? lift > .15 : Math.max(0, high) + lift > PIER.deck);
}
// src/world/home.ts
/** Szerokość przejścia w drzwiach. */
var DOORWAY = 1.5;
/** Tyle najwyżej może się różnić grunt pod domem. */
var MAX_SLOPE = 1.5;
var WALL = .1;
/** Z takiej różnicy poziomów da się wejść po stopniach na próg. */
var THRESHOLD = 1.8;
var corners = (cell) => {
	const o = cellCenter(cell);
	return [
		-1,
		0,
		1
	].flatMap((i) => [
		-1,
		0,
		1
	].map((j) => ({
		x: o.x + i * 3 / 2,
		z: o.z + j * 3 / 2
	})));
};
/** Podłoga leży tuż nad najwyższym punktem gruntu pod domem, więc trawa i piasek nie wchodzą do środka. */
function levelGround(field, plan, place) {
	const ground = plan.rooms[0].flatMap(corners).map((p) => {
		const at = fromPlan(place, p);
		return field.heightAt(at.x, at.z);
	});
	return {
		base: Math.max(...ground) + .14,
		lowest: Math.min(...ground)
	};
}
var distanceTo = (plan, place, p) => {
	const local = toPlan(place, p);
	return Math.min(...plan.rooms[0].map((cell) => {
		const o = cellCenter(cell);
		return Math.hypot(Math.max(0, Math.abs(local.x - o.x) - 1.5), Math.max(0, Math.abs(local.z - o.z) - 1.5));
	}));
};
/** Czy dom zmieści się w tym miejscu. Małe rzeczy na ziemi nie przeszkadzają. */
function siteProblem(field, plan, place, obstacles, neighbours = []) {
	if (plan.rooms[0].flatMap(corners).map((p) => fromPlan(place, p)).some((p) => field.margin(p) < field.inset + 1)) return "edge";
	const { base, lowest } = levelGround(field, plan, place);
	if (lowest < .25) return "water";
	const near = neighbours.filter((one) => aligned(one.place, place));
	if (near.some((one) => overlaps(one, {
		place: {
			...place,
			zone: 0
		},
		plan
	}))) return "building";
	const hit = obstacles.find((o) => o.radius > 0 && distanceTo(plan, place, o) < o.radius + .5);
	if (hit) return hit.building ? "building" : hit.tree ? "tree" : "rock";
	if (base - lowest > MAX_SLOPE) return "steep";
	return near.filter((one) => plan.rooms[0].some((cell) => [
		0,
		1,
		2,
		3
	].some((way) => beside([one], {
		place: {
			...place,
			zone: 0
		},
		plan
	}, 0, cell, way)))).some((one) => {
		const other = levelGround(field, one.plan, one.place);
		return Math.max(base, other.base) - Math.min(lowest, other.lowest) > 2.2;
	}) ? "steep" : null;
}
/** Wszystkie domy na mapie. Połączone mają podłogi na tej samej wysokości. */
function createHomes(field, houses) {
	const base = new Map(houses.map((house) => [house, levelGround(field, house.plan, house.place).base]));
	const next = (house) => house.plan.joints ? houses.filter((one) => one !== house && one.plan.joints && LEVELS.some((level) => house.plan.rooms[level].some((cell) => [
		0,
		1,
		2,
		3
	].some((way) => beside([one], house, level, cell, way))))) : [];
	const seen = /* @__PURE__ */ new Set();
	for (const house of houses) {
		if (seen.has(house)) continue;
		const group = [house];
		for (const one of group) for (const other of next(one)) if (!group.includes(other)) group.push(other);
		const top = Math.max(...group.map((one) => base.get(one)));
		for (const one of group) {
			base.set(one, top);
			seen.add(one);
		}
	}
	return houses.map((house) => createHome(field, house, houses, base.get(house)));
}
function createHome(field, house, houses = [], floor) {
	const { place, plan } = house, built = new Set(house.built), ground = levelGround(field, plan, place), { lowest } = ground, base = floor ?? ground.base;
	/** Gotowe schody z danego poziomu w górę. Drabina nie zmienia podłogi, wchodzi się po niej przyciskiem. */
	const stairs = LEVELS.map((level) => {
		const rise = plan.stairs[level];
		return rise && !rise.ladder && built.has(riseId(level, rise)) ? rise : null;
	});
	const cellOf = (p) => {
		const cell = cellUnder(place, p);
		return plan.rooms[0].includes(cell) ? cell : -1;
	};
	const floored = (level, cell) => built.has(`floor${level}:${cell}`);
	/** Jak wysoko na schodach jest punkt: 0 na dole, 1 na górze. */
	const climb = (rise, p) => {
		const local = toPlan(place, p), o = cellCenter(rise.cell), along = [
			o.z - local.z,
			local.x - o.x,
			local.z - o.z,
			o.x - local.x
		][rise.way];
		return Math.min(1, Math.max(0, along / 3 + .5));
	};
	const segments = LEVELS.map(() => []);
	const block = (level, edge) => {
		segments[level].push(edgeEnds(edge));
	};
	for (const level of LEVELS) for (const { edge, kind } of wallsOf(plan, level)) {
		if (!built.has(`${kind}${level}:${edge}`)) continue;
		if (kind !== "door") {
			block(level, edge);
			continue;
		}
		const [a, b] = edgeEnds(edge), share = (1 - DOORWAY / 3) / 2, at = (t) => ({
			x: a.x + (b.x - a.x) * t,
			z: a.z + (b.z - a.z) * t
		});
		segments[level].push([a, at(share)], [at(1 - share), b]);
	}
	for (const level of LEVELS) if (level > 0) {
		for (const cell of plan.rooms[level]) if (floored(level, cell)) for (let way = 0; way < 4; way++) {
			const next = neighbour(cell, way), hole = stairs[level - 1];
			if (hole && next === hole.cell && way === (hole.way + 2) % 4 || plan.rooms[level].includes(next) && floored(level, next)) continue;
			const other = plan.joints && !plan.rooms[level].includes(next) ? beside(houses, house, level, cell, way) : null;
			if (!other?.house.built.includes(`floor${level}:${other.cell}`)) block(level, edgeOf(cell, way));
		}
	}
	stairs.forEach((rise, i) => {
		if (!rise) return;
		const level = i, upper = i + 1;
		for (let way = 0; way < 4; way++) {
			const next = neighbour(rise.cell, way);
			if (way !== (rise.way + 2) % 4) block(level, edgeOf(rise.cell, way));
			if (way !== rise.way || !floored(upper, next) || edgeKind(plan, upper, edgeOf(rise.cell, way)) !== "open") block(upper, edgeOf(rise.cell, way));
		}
	});
	/** Schody pod nogami kogoś, kto jest na danym poziomie: te w górę albo te, którymi wszedł. */
	const stepsAt = (level, cell) => {
		for (const from of [level, level - 1]) {
			const rise = stairs[from];
			if (rise?.cell === cell) return {
				from,
				rise
			};
		}
		return null;
	};
	const levelAt = (p) => {
		const cell = cellOf(p);
		if (cell < 0) return 0;
		const level = p.level ?? 0, steps = stepsAt(level, cell);
		if (steps) return climb(steps.rise, p) > .5 ? steps.from + 1 : steps.from;
		return LEVELS.filter((one) => one <= level && one > 0 && floored(one, cell)).at(-1) ?? 0;
	};
	return {
		house,
		base,
		lowest,
		solid(x, y, z) {
			const cell = cellOf({
				x,
				z
			});
			if (cell < 0) return false;
			const top = [
				3,
				2,
				1,
				0
			].find((level) => built.has(`roof${level}:${cell}`)) ?? (floored(0, cell) ? -1 : -2);
			return y < base + (top + 1) * 2.7 + (top >= 0 ? .9 : .2) && top > -2;
		},
		cellAt: cellOf,
		levelAt,
		floorAt(p) {
			const cell = cellOf(p);
			if (cell < 0) return null;
			const steps = stepsAt(p.level ?? 0, cell);
			if (steps) return base + (steps.from + climb(steps.rise, p)) * STOREY;
			const level = levelAt(p);
			return level > 0 || floored(0, cell) ? base + level * STOREY : null;
		},
		push(p, body) {
			const local = toPlan(place, p), gap = body + WALL, level = cellOf(p) < 0 ? p.level ?? 0 : levelAt(p);
			for (let pass = 0; pass < 2; pass++) for (const [a, b] of segments[level]) {
				const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((local.x - a.x) * dx + (local.z - a.z) * dz) / (dx * dx + dz * dz)));
				const nx = local.x - a.x - dx * t, nz = local.z - a.z - dz * t, d = Math.hypot(nx, nz);
				if (d >= gap || d === 0) continue;
				local.x += nx / d * (gap - d);
				local.z += nz / d * (gap - d);
			}
			return fromPlan(place, local);
		},
		distance: (p) => distanceTo(plan, place, p)
	};
}
/** W wodzie postać porusza się wolniej. */
var SWIM_PACE = .6;
var REACH = 2.4;
var BODY = .35;
var MAX_CLIMB = 1.1;
var BUCKET = 8;
var isHazard = (item) => Object.hasOwn(hazards, item.kind);
var isEntrance = (item) => item.site !== void 0;
var isTarget = (item) => item.kind === "water" || isNode(item);
/** Jak wysoko sięgają przeszkody, które zasłaniają kamerę. */
var heights = {
	rock: .9,
	spire: 2.6,
	hull: 2.4,
	lava: .1,
	tiki: 3.4,
	moai: 3.1
};
/** Niskie przeszkody, które da się przeskoczyć, z wysokością przed przeskalowaniem. */
var hops = {
	rock: .8,
	boulder: .9,
	fallenObsidian: 1,
	fallenLog: .6,
	crate: .8,
	barrel: .9,
	seaBoulder: .8
};
/** Na ciasnym podeście chodzi się wolniej. */
var TOWER_PACE = .5;
/** Tak wysoki jest pojemnik gracza. */
var STORE_TOP = .85;
var isNode = (item) => Object.hasOwn(gatherNodes, item.kind);
function createWalker(field, items) {
	const buckets = /* @__PURE__ */ new Map(), removed = /* @__PURE__ */ new Set();
	const keyOf = (i, j) => (i + 2e4) * 4e4 + j + 2e4;
	let blocks = [], homes = [], piers = [], towers = [], covered = /* @__PURE__ */ new Set();
	/** Większe niż kratka, np. jezioro lawy: sprawdzane zawsze. */
	const wide = [];
	const add = (more) => {
		for (const item of more) {
			if (item.kind === "lava") {
				wide.push(item);
				continue;
			}
			if (item.radius === 0 && !isTarget(item) && !isHazard(item)) continue;
			const key = keyOf(Math.floor(item.x / BUCKET), Math.floor(item.z / BUCKET)), bucket = buckets.get(key);
			if (bucket) bucket.push(item);
			else buckets.set(key, [item]);
		}
	};
	add(items);
	const around = (p, reach = 1) => {
		const cx = Math.floor(p.x / BUCKET), cz = Math.floor(p.z / BUCKET), found = wide.filter((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + (reach + 1) * BUCKET);
		for (let i = -reach; i <= reach; i++) for (let j = -reach; j <= reach; j++) for (const item of buckets.get(keyOf(cx + i, cz + j)) ?? []) if (!removed.has(item.id) && !covered.has(item.id)) found.push(item);
		return found;
	};
	const floorAt = (p) => {
		for (const home of homes) {
			const y = home.floorAt(p);
			if (y !== null) return y;
		}
		return null;
	};
	const walls = [
		...field.ruins ?? [],
		...field.mounds ?? [],
		...field.stations ?? []
	], waterAt = field.waterAt ?? (() => 0);
	const ruinsAt = (p, pad = 2) => walls.filter((ruin) => ruin.within(p, pad));
	/** Góra ruiny, na której stoi postać. */
	const ruinTop = (p) => {
		for (const ruin of ruinsAt(p, 0)) {
			const y = ruin.topAt(p);
			if (y !== null) return y;
		}
		return null;
	};
	const groundAt = (p) => (piers.length && pierUnder(piers, p) ? PIER.deck : null) ?? ruinTop(p) ?? field.heightAt(p.x, p.z);
	/** Czy przeszkoda jest na tej samej wysokości. Mury są wysokie, więc beczka pod nimi nie zatrzymuje kogoś na górze. */
	const level = (item, y) => ruinsAt(item).length === 0 || Math.abs(item.y - y) < 2;
	/** Bryła ruin i skały jaskini zatrzymują same, więc wejście do nich nie ma własnego koła. */
	const isObstacle = (item) => item.radius > 0 && !isEntrance(item);
	const inHouse = (p, pad) => homes.some((home) => home.distance(p) < pad);
	/** Wypycha ze ścian i ustala piętro. */
	const settle = (p) => {
		for (const home of homes) if (home.distance(p) < 2) p = {
			...home.push(p, BODY),
			level: p.level
		};
		const level = homes.find((one) => one.cellAt(p) >= 0)?.levelAt(p) ?? 0;
		return level ? {
			x: p.x,
			z: p.z,
			level
		} : {
			x: p.x,
			z: p.z
		};
	};
	const allowed = (from, to, lift = 0) => {
		const crossing = piers.length ? crossesPier(piers, from, to, (p) => field.heightAt(p.x, p.z), lift) : null;
		if (crossing !== null) return crossing;
		if (homes.length) {
			const a = floorAt(from), b = floorAt(to);
			if (a !== null || b !== null) return Math.abs((a ?? field.heightAt(from.x, from.z)) - (b ?? field.heightAt(to.x, to.z))) < THRESHOLD;
		}
		if (ruinsAt(from).length || ruinsAt(to).length) return climbable(groundAt(from), groundAt(to), Math.hypot(to.x - from.x, to.z - from.z));
		return Math.max(waterAt(to.x, to.z) + WADE_DEPTH, field.heightAt(to.x, to.z)) - Math.max(waterAt(from.x, from.z) + WADE_DEPTH, field.heightAt(from.x, from.z)) <= Math.hypot(to.x - from.x, to.z - from.z) * MAX_CLIMB + 1e-6;
	};
	const obstacles = (place, except = {}) => [
		...ruinsAt(place, 40).flatMap(({ guards }) => guards.map((o) => ({
			...o,
			building: true
		}))),
		...around(place, 3).filter(isObstacle).map((o) => ({
			x: o.x,
			z: o.z,
			radius: o.radius,
			tree: treeKinds.has(o.kind)
		})),
		...blocks.filter((o) => (o.raft === void 0 || o.raft !== except.raft) && !(o.store && except.house && homes.some((home) => home.house === except.house && home.distance(o) === 0))).map((o) => ({
			...o,
			building: true
		})),
		...homes.filter((home) => home.house !== except.house && !except.joined?.includes(home.house)).flatMap(({ house }) => house.plan.rooms[0].map((cell) => ({
			...fromPlan(house.place, cellCenter(cell)),
			radius: 2.25,
			building: true
		})))
	];
	const clearSpot = (from, direction, radius, near = 1.4) => {
		const facing = Math.atan2(direction.x, direction.z);
		const fits = (p) => {
			const ring = Array.from({ length: 8 }, (_, i) => field.heightAt(p.x + Math.cos(i * Math.PI / 4) * radius, p.z + Math.sin(i * Math.PI / 4) * radius));
			return field.margin(p) >= radius + field.inset && !pierUnder(piers, p, radius) && !inHouse(p, radius + .4) && ruinsAt(p, radius).every((ruin) => ruin.distance(p) > radius + .4) && Math.min(...ring) > .15 && Math.max(...ring) - Math.min(...ring) < .35 + radius * .35 && ![...around(p).filter((o) => !isRuin(o.kind)), ...blocks].some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + radius + .4);
		};
		return spiral(from, facing, radius + near, radius + 6, .7, fits);
	};
	/** Najpierw na wprost, potem na przemian coraz bardziej w bok i coraz dalej. */
	const spiral = (from, facing, near, far, step, fits) => {
		for (let away = near; away < far; away += step) for (let i = 0; i < 16; i++) {
			const angle = facing + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8), p = {
				x: from.x + Math.sin(angle) * away,
				z: from.z + Math.cos(angle) * away
			};
			if (fits(p)) return p;
		}
		return null;
	};
	return {
		step(from, direction, dt, stranger = false, lift = 0) {
			const tower = towerUnder(towers, from);
			if (tower) return onDeck(tower, {
				x: from.x + direction.x * 4 * dt * TOWER_PACE,
				z: from.z + direction.z * 4 * dt * TOWER_PACE
			});
			if (from.level && floorAt(from) === null) from = {
				x: from.x,
				z: from.z
			};
			const strength = Math.hypot(direction.x, direction.z);
			if (strength < .05) return from;
			const speed = 4 * Math.min(1, strength) / strength;
			const slow = !(piers.length && pierUnder(piers, from)) && field.heightAt(from.x, from.z) < waterAt(from.x, from.z) - .15 ? SWIM_PACE : 1;
			const dx = direction.x * speed * slow * dt, dz = direction.z * speed * slow * dt;
			const upstairs = from.level, ruins = ruinsAt(from), stood = ruins.length ? groundAt(from) : 0;
			const slide = (p) => ruins.reduce((at, ruin) => ({
				...ruin.push(at, BODY, stood),
				level: upstairs
			}), p);
			const aslant = ruins.length ? [
				.5,
				-.5,
				1,
				-1,
				1.35,
				-1.35
			].map((turn) => ({
				x: from.x + (dx * Math.cos(turn) - dz * Math.sin(turn)) * Math.cos(turn),
				z: from.z + (dx * Math.sin(turn) + dz * Math.cos(turn)) * Math.cos(turn),
				level: upstairs
			})) : [];
			const to = [
				{
					x: from.x + dx,
					z: from.z + dz,
					level: upstairs
				},
				...aslant,
				{
					x: from.x + dx,
					z: from.z,
					level: upstairs
				},
				{
					x: from.x,
					z: from.z + dz,
					level: upstairs
				}
			].map(slide).find((p) => allowed(from, p, lift));
			if (!to) return from;
			const feet = lift > 0 ? (ruins.length ? stood : field.heightAt(from.x, from.z)) + lift : -1e400, cleared = (o) => hops[o.kind] !== void 0 && feet > o.y + hops[o.kind] * o.scale;
			const near = around(to).filter((o) => isObstacle(o) && !cleared(o) && (ruins.length === 0 || level(o, stood)));
			for (const o of [...near, ...blocks.filter((block) => (block.level ?? 0) === (to.level ?? 0) && (stranger || !block.gate) && !(block.store && lift > STORE_TOP))]) {
				if (o.radius === 0) continue;
				const gap = o.radius + BODY, d = Math.hypot(to.x - o.x, to.z - o.z);
				if (d >= gap || d === 0) continue;
				const side = (to.x - o.x) * dz - (to.z - o.z) * dx >= 0 ? -1 : 1, push = .4 * Math.hypot(dx, dz);
				const nx = (to.x - o.x) / d, nz = (to.z - o.z) / d;
				to.x = o.x + nx * gap + nz * side * push;
				to.z = o.z + nz * gap - nx * side * push;
			}
			if (ruins.length) {
				const safe = slide(to);
				if (!allowed(from, safe)) return from;
				Object.assign(to, safe);
			}
			if (piers.length && !allowed(from, to, lift)) return from;
			const waist = field.heightAt(from.x, from.z) + 1;
			if (field.solid(to.x, waist, to.z) && !field.solid(from.x, waist, from.z)) return from;
			if (homes.length === 0) return field.keep(to, BODY);
			const at = settle(to);
			return at.level ? at : field.keep(at, BODY);
		},
		nearest(from, can) {
			let best = null, bestDistance = REACH * 2;
			if (from.level) return null;
			const barred = blocks.filter((o) => o.bars && Math.hypot(o.x - from.x, o.z - from.z) < 3.4);
			const behindBars = (a, b) => barred.some((o) => {
				const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((o.x - a.x) * dx + (o.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
				return Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) < o.radius;
			});
			const ruins = ruinsAt(from, REACH), stood = ruins.length ? groundAt(from) : 0;
			for (const item of around(from)) {
				if (!isTarget(item)) continue;
				const d = Math.hypot(item.x - from.x, item.z - from.z) - item.radius;
				if (ruins.length && Math.abs(item.y - stood) > 1.6) continue;
				if (d >= 2.4) continue;
				const rank = d + (can && !can(item.kind) ? REACH : 0);
				if (rank < bestDistance && !(barred.length && behindBars(from, item))) {
					bestDistance = rank;
					best = item;
				}
			}
			if (best?.kind === "tree") {
				const tree = best, near = around(from);
				return near.find((o) => o.kind === "vine" && hostOf(o, near) === tree) ?? best;
			}
			return best;
		},
		hazardAt: (from) => (from.level ? [] : around(from)).filter(isHazard).find((o) => Math.hypot(o.x - from.x, o.z - from.z) < 1.3) ?? null,
		arrival(wish, lowest = .3) {
			if (homes.some((home) => home.floorAt(wish) !== null)) return settle(wish);
			if (ruinTop(wish) !== null || pierUnder(piers, wish)) return {
				x: wish.x,
				z: wish.z
			};
			for (let r = 0; r < 250; r += 1.5) {
				const count = Math.max(1, Math.round(r * 2));
				for (let i = 0; i < count; i++) {
					const angle = i / count * Math.PI * 2, p = {
						x: wish.x + Math.cos(angle) * r,
						z: wish.z + Math.sin(angle) * r
					};
					if (field.margin(p) >= field.inset && field.heightAt(p.x, p.z) > waterAt(p.x, p.z) + lowest && !inHouse(p, .6499999999999999) && ruinsAt(p).every((ruin) => ruin.distance(p) > .44999999999999996) && ![...around(p).filter(isObstacle), ...blocks].some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + BODY + .3)) return p;
				}
			}
			return {
				x: wish.x,
				z: wish.z
			};
		},
		insideRock: (x, y, z) => field.solid(x, y, z) || ruinsAt({
			x,
			z
		}, 1).some((ruin) => ruin.solid(x, y, z)) || around({
			x,
			z
		}).some((o) => heights[o.kind] !== void 0 && y < o.y + o.scale * heights[o.kind] && Math.hypot(o.x - x, o.z - z) < o.radius + .35) || blocks.some((o) => o.radius > 1 && y < Math.max(0, field.heightAt(o.x, o.z)) + 2.3 && Math.hypot(o.x - x, o.z - z) < o.radius + .2),
		insideTrunk: (x, z) => around({
			x,
			z
		}).some((o) => treeKinds.has(o.kind) && Math.hypot(o.x - x, o.z - z) < o.radius * .75 + .15),
		stopsShot: (x, y, z) => y <= (ruinsAt({
			x,
			z
		}, 0).length ? groundAt({
			x,
			z
		}) : field.heightAt(x, z)) || field.solid(x, y, z) || ruinsAt({
			x,
			z
		}, 1).some((ruin) => ruin.solid(x, y, z)) || homes.some((home) => home.solid(x, y, z)) || around({
			x,
			z
		}).some((o) => isObstacle(o) && y < o.y + o.scale * (heights[o.kind] ?? (treeKinds.has(o.kind) ? 5 : 1.1)) && Math.hypot(o.x - x, o.z - z) < o.radius * (treeKinds.has(o.kind) ? .75 : 1)) || blocks.some((o) => y < field.heightAt(o.x, o.z) + (o.low ? 1.2 : 1.6) && Math.hypot(o.x - x, o.z - z) < o.radius * (o.low ? 1 : .8)),
		clearSpot: (from, direction, radius) => clearSpot(from, direction, radius),
		storeSpot(from, direction, radius) {
			const home = homes.find((one) => one.floorAt(from) !== null);
			if (!home) return clearSpot(from, direction, radius, .9);
			const level = home.levelAt(from), floor = home.floorAt(from), { plan, place } = home.house;
			const doors = wallsOf(plan, level).filter(({ kind }) => kind === "door").map(({ edge }) => {
				const [a, b] = edgeEnds(edge);
				return fromPlan(place, {
					x: (a.x + b.x) / 2,
					z: (a.z + b.z) / 2
				});
			});
			const found = spiral(from, Math.atan2(direction.x, direction.z), radius + BODY + .1, 3, .25, (p) => {
				const at = {
					...p,
					level
				}, y = home.floorAt(at), pushed = home.push(at, radius - .1);
				return y !== null && Math.abs(y - floor) < .05 && plan.stairs.every((rise) => rise?.cell !== home.cellAt(p)) && Math.hypot(pushed.x - p.x, pushed.z - p.z) < .01 && doors.every((door) => Math.hypot(door.x - p.x, door.z - p.z) > radius + 1) && !blocks.some((o) => (o.level ?? 0) === level && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + radius);
			});
			return found && {
				...found,
				...level && { level }
			};
		},
		clearLine(from, to) {
			const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / .7);
			for (let i = 1; i <= steps; i++) {
				const p = {
					x: from.x + (to.x - from.x) * i / steps,
					z: from.z + (to.z - from.z) * i / steps
				};
				if (field.heightAt(p.x, p.z) < waterAt(p.x, p.z) + -.75 && !pierUnder(piers, p) || field.solid(p.x, field.heightAt(p.x, p.z) + .5, p.z) || inHouse(p, .5) || ruinsAt(p).length > 0 && !climbable(groundAt(from), groundAt(p), .7) || [...around(p).filter(isObstacle), ...blocks].some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + .5)) return false;
			}
			return true;
		},
		setHouses(houses) {
			homes = createHomes(field, houses);
			covered = /* @__PURE__ */ new Set();
			covered = new Set(homes.flatMap((home) => around(home.house.place, 2).filter((item) => home.distance(item) < .6).map(({ id }) => id)));
		},
		add,
		swap(old, next) {
			for (const one of old) {
				removed.delete(one.id);
				const list = buckets.get(keyOf(Math.floor(one.x / BUCKET), Math.floor(one.z / BUCKET))), at = list?.indexOf(one) ?? -1;
				if (at >= 0) list.splice(at, 1);
			}
			for (const { id } of next) removed.delete(id);
			add(next);
		},
		restore: (ids) => {
			for (const id of ids) removed.delete(id);
		},
		homes: () => homes,
		footing(p) {
			const tower = towerUnder(towers, p);
			return tower ? field.heightAt(tower.x, tower.z) + TOWER.deck : floorAt(p) ?? groundAt(p);
		},
		siteProblem: (plan, place, except) => {
			const others = homes.map(({ house }) => house).filter((house) => house !== except);
			return siteProblem(field, plan, place, obstacles(place, {
				house: except,
				joined: others.filter((house) => aligned(house.place, place))
			}), others);
		},
		obstacles,
		blockAt: (p, radius, counts = () => true) => blocks.some((o) => !o.level && Math.hypot(o.x - p.x, o.z - p.z) < o.radius + radius && counts(o)),
		setPiers: (next) => {
			piers = next;
		},
		setTowers: (next) => {
			towers = next;
		},
		setBlocks: (next) => {
			blocks = next;
		},
		remove: (id) => {
			removed.add(id);
		}
	};
}
// src/game/layout.ts
/** Jak daleko od Wyspy Rozbitków leży wyspa, w heksach. Blisko jest to, co potrzebne wcześniej, a najdalej to, co najcenniejsze. */
var reach = [
	0,
	2.8,
	3.5,
	3.3,
	4.5,
	2.7,
	3.6,
	3.3,
	4.3
];
var away = (a, b) => {
	const q = a.q - b.q, r = a.r - b.r;
	return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
};
/**
* Losuje przesunięcia wysp względem ich miejsca w `zones`. Wyspa Rozbitków zostaje w środku, a każda inna dostaje
* własny wycinek morza dookoła niej i najbliższe wolne miejsce przy swojej odległości.
*/
function rollLayout(seed) {
	const rng = createRng(seed + 7411), cells = islands.map((_, island) => zones.filter((zone) => zone.island === island));
	const others = islands.map((_, island) => island).slice(1), slots = others.map((_, slot) => slot);
	for (let i = slots.length - 1; i > 0; i--) {
		const j = Math.floor(rng() * (i + 1));
		[slots[i], slots[j]] = [slots[j], slots[i]];
	}
	const turn = rng() * Math.PI * 2, shifts = islands.map(() => ({
		q: 0,
		r: 0
	})), taken = [...cells[0]];
	for (const [index, island] of others.map((island, index) => [index, island]).sort((a, b) => reach[a[1]] - reach[b[1]])) {
		const angle = turn + (slots[index] + (rng() - .5) * .5) / others.length * Math.PI * 2, far = reach[island] + (rng() - .5) * .4, mine = cells[island];
		const x = Math.cos(angle) * far, z = Math.sin(angle) * far, middle = {
			q: mine.reduce((sum, o) => sum + o.q, 0) / mine.length,
			r: mine.reduce((sum, o) => sum + o.r, 0) / mine.length
		};
		let best = null, least = 1e400;
		for (let q = -10; q <= 10; q++) for (let r = -10; r <= 10; r++) {
			const at = {
				q: middle.q + q,
				r: middle.r + r
			}, off = Math.hypot(at.q + at.r / 2 - x, at.r * Math.sqrt(3) / 2 - z);
			if (off < least && mine.every((one) => taken.every((other) => away({
				q: one.q + q,
				r: one.r + r
			}, other) >= 2))) {
				least = off;
				best = {
					q,
					r
				};
			}
		}
		shifts[island] = best;
		taken.push(...mine.map((one) => ({
			q: one.q + best.q,
			r: one.r + best.r
		})));
	}
	return shifts;
}
// src/world/tumble.ts
var plain = {
	radius: .08,
	bounce: .25,
	slide: .55,
	drag: 7
};
var stuffs = {
	stone: {
		radius: .1,
		bounce: .38,
		slide: .72,
		drag: 4.5
	},
	coconut: {
		radius: .14,
		bounce: .45,
		slide: .82,
		drag: 2.4
	},
	stick: {
		radius: .05,
		bounce: .3,
		slide: .5,
		drag: 8
	},
	torch: {
		radius: .06,
		bounce: .2,
		slide: .45,
		drag: 8
	}
};
var stuffOf = (id) => stuffs[id] ?? plain;
var GRAVITY = 9.8;
/** Po tylu sekundach rzecz zostaje tam, gdzie jest, choćby dalej się toczyła. */
var LIMIT = 9;
var STEP = 1 / 90;
var STILL = .35;
/** Przesuwa rzecz o `dt` sekund. Zwraca prawdę, gdy już leży. */
function tumble(one, dt, { ground, solid }) {
	const { radius, bounce, slide, drag } = stuffOf(one.itemId);
	for (let left = dt; left > 1e-6; left -= STEP) {
		const part = Math.min(STEP, left);
		one.time += part;
		if (one.time > LIMIT) {
			one.y = ground(one.x, one.z, one.y);
			return true;
		}
		one.vy -= GRAVITY * part;
		let x = one.x + one.vx * part, y = one.y + one.vy * part, z = one.z + one.vz * part;
		if (solid(x, y + .02, z) && !solid(one.x, one.y + .02, one.z)) {
			const wall = solid(x, y + .02, one.z), side = solid(one.x, y + .02, z);
			if (wall || !side) {
				one.vx *= -bounce;
				x = one.x;
			}
			if (side || !wall) {
				one.vz *= -bounce;
				z = one.z;
			}
		}
		const floor = ground(x, z, y) + radius;
		if (y <= floor) {
			const nx = ground(x - .2, z, y) - ground(x + .2, z, y), nz = ground(x, z - .2, y) - ground(x, z + .2, y), size = Math.hypot(nx, .4, nz), n = {
				x: nx / size,
				y: .4 / size,
				z: nz / size
			};
			const into = one.vx * n.x + one.vy * n.y + one.vz * n.z;
			y = floor;
			if (into < 0) {
				const along = {
					x: one.vx - into * n.x,
					y: one.vy - into * n.y,
					z: one.vz - into * n.z
				}, hard = into < -1.1;
				const speed = Math.hypot(along.x, along.y, along.z), keep = hard ? slide : Math.max(0, 1 - drag * part / (speed || 1)), up = hard ? -into * bounce : 0;
				one.vx = along.x * keep + n.x * up;
				one.vy = along.y * keep + n.y * up;
				one.vz = along.z * keep + n.z * up;
				if (!hard && speed * keep < STILL) {
					one.x = x;
					one.y = floor - radius;
					one.z = z;
					return true;
				}
			}
		}
		one.roll += Math.hypot(x - one.x, z - one.z) / Math.max(radius, .08) * .6;
		one.x = x;
		one.y = y;
		one.z = z;
	}
	return false;
}
/** Cały ruch od początku do końca, co 1/30 sekundy: dzięki temu z góry wiadomo, gdzie rzecz się zatrzyma. */
function track(from, around) {
	const one = { ...from }, path = [{ ...one }];
	for (let i = 0; i < 272; i++) {
		const done = tumble(one, 1 / 30, around);
		path.push({ ...one });
		if (done) break;
	}
	return path;
}
/** Rozrzuca rzeczy wokół miejsca, na przykład odłamki głazu. `random` pochodzi z generatora z seedem. */
function scatterFrom(at, list, random, { out = 2.6, up = 3 } = {}) {
	const turn = random() * Math.PI * 2;
	return list.map((itemId, i) => {
		const angle = turn + i / list.length * Math.PI * 2 + (random() - .5) * .7, speed = out * (.55 + random() * .9);
		return {
			itemId,
			x: at.x + Math.sin(angle) * .35,
			y: at.y,
			z: at.z + Math.cos(angle) * .35,
			vx: Math.sin(angle) * speed,
			vy: up * (.5 + random() * .8),
			vz: Math.cos(angle) * speed,
			roll: random() * 6,
			time: 0
		};
	});
}
// src/world/felling.ts
/** `from` to miejsce gracza: drzewo pada w przeciwną stronę. `dry` mówi, czy w danym miejscu rzecz da się potem podnieść. */
function landingsOf(item, from, around, dry) {
	const away = Math.hypot(item.x - from.x, item.z - from.z) || 1, way = {
		x: (item.x - from.x) / away,
		z: (item.z - from.z) / away
	}, turn = Math.atan2(way.x, way.z);
	const stay = (p) => ({
		...p,
		y: around.ground(p.x, p.z, item.y + 1)
	}), kept = /* @__PURE__ */ new Map();
	/** Najpierw tam, gdzie upadło drzewo, a gdy jest tam woda, ściana albo zbocze, to coraz bliżej gracza. */
	const settle = (along, side) => {
		for (let k = 0; k < 12; k++) {
			const reach = along * (1 - k / 8), p = {
				x: item.x + way.x * reach + way.z * side,
				z: item.z + way.z * reach - way.x * side
			}, spot = stay(p);
			if (dry(p) && Math.abs(spot.y - item.y) < 2.5 && !around.solid(p.x, spot.y + .4, p.z)) return spot;
		}
		return stay(from);
	};
	const find = (id, index) => {
		if (treeKinds.has(item.kind)) {
			if (id === "trunk") return {
				...settle(1.8 + index * 2.4000000000000004, 0),
				turn
			};
			if (id !== "coconut") return settle(id === "leaf" ? 4.4 : 1.6 + index * .9, id === "leaf" ? .6 : index % 2 ? .8 : -.8);
		}
		const start = id === "coconut" ? { ...settle(4.6, 0) } : {
			x: item.x,
			y: item.y,
			z: item.z
		}, random = createRng(item.id * 31 + index * 977 + 5);
		const [first] = scatterFrom({
			...start,
			y: start.y + .7
		}, [id], random, {
			out: id === "coconut" ? 1.2 : 1.7,
			up: id === "coconut" ? 1.2 : 3
		}), path = track(first, around), end = path.at(-1);
		return dry(end) && Math.abs(end.y - item.y) < 4 ? {
			x: end.x,
			y: end.y,
			z: end.z,
			path
		} : settle(1, index % 2 ? .7 : -.7);
	};
	return (id, index) => {
		const key = `${id}${index}`;
		if (!kept.has(key)) kept.set(key, find(id, index));
		return kept.get(key);
	};
}
// src/world/finds.ts
/** Ile czego zostawia burza: na plaży to, co wyrzuciło morze, a w głębi to, co nałamał i odsłonił wiatr. `odds` to szansa w procentach. */
var washed = [
	{
		kind: "driftwood",
		count: 5,
		beach: true,
		scale: 1.1
	},
	{
		kind: "shell",
		count: 12,
		beach: true,
		scale: 1.1
	},
	{
		kind: "washedCan",
		count: 1,
		odds: 40,
		beach: true,
		scale: 1
	},
	{
		kind: "suitcase",
		count: 1,
		odds: 30,
		beach: true,
		scale: 1
	},
	{
		kind: "stickPile",
		count: 4,
		beach: true,
		scale: 1.05
	},
	{
		kind: "stone",
		count: 6,
		beach: true,
		scale: 1.1
	},
	{
		kind: "stickPile",
		count: 12,
		beach: false,
		scale: 1.05
	},
	{
		kind: "stone",
		count: 10,
		beach: false,
		scale: 1.1
	}
];
/** Czy w tym miejscu heksu może coś leżeć: sucha, wolna ziemia z dala od ruin, stawu i lawy. */
function openOn(land, zone, items) {
	const { center, ruins, stations, pond, lava } = land.fields[zone], solid = items.filter((o) => o.radius > 0 || o.kind === "water"), structures = [...ruins, ...stations];
	const CELL = 8, REACH = 4, key = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL), cells = /* @__PURE__ */ new Map(), big = solid.filter((o) => o.radius > REACH);
	for (const o of solid) if (o.radius <= REACH) {
		const at = key(o.x, o.z), list = cells.get(at);
		if (list) list.push(o);
		else cells.set(at, [o]);
	}
	const blocked = (list, p, room) => list !== void 0 && list.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + room);
	const clear = (p, room) => {
		if (blocked(big, p, room)) return false;
		for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (blocked(cells.get(key(p.x + i * CELL, p.z + j * CELL)), p, room)) return false;
		return true;
	};
	return (p, room) => nearestSide({
		x: p.x - center.x,
		z: p.z - center.z
	}).distance > 3 && !(pond && Math.hypot(p.x - pond.x, p.z - pond.z) < 18) && !(lava && Math.hypot(p.x - lava.x, p.z - lava.z) < 36) && clear(p, room) && land.heightAt(p.x, p.z) > .3 && !structures.some((o) => o.within(p, 2));
}
var freeUnder = (land, zone, items) => {
	const open = openOn(land, zone, items);
	return (p) => open(p, .4);
};
/** Co leży teraz na heksie poza tym, co było tam od początku. `items` to stałe rzeczy z tego heksu, także ścięte, a `gone` to numery ściętych: spod ściętej palmy kokos znika. */
function findsOn(land, zone, items, { storms, day, sprouts = [], eruptions = [], plenty }, gone = /* @__PURE__ */ new Set()) {
	const { center } = land.fields[zone], found = [];
	const open = openOn(land, zone, items), free = (p, room) => open(p, room) && !found.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 2.5);
	const lay = (id, kind, { x, z }, scale, rng, turn = rng() * Math.PI * 2, radius = 0) => found.push({
		id: worldId(zone, id),
		kind,
		x,
		z,
		y: land.heightAt(x, z),
		scale,
		turn,
		tint: rng(),
		radius
	});
	if (storms > 0) {
		let id = FINDS.storm;
		for (const { kind, count, odds = 100, beach, scale } of washed) for (let i = 0; i < count; i++, id++) {
			const rng = createRng(land.seed * 97 + zone * 7919 + storms * 104729 + id);
			if (rng() * 100 >= odds) continue;
			for (let attempt = 0; attempt < 1500; attempt++) {
				const p = {
					x: center.x + (rng() * 2 - 1) * CORNER,
					z: center.z + (rng() * 2 - 1) * CORNER
				}, shore = land.shoreAt(p.x, p.z);
				if (!(beach ? shore > 1.5 && shore < 15 : shore > 20) || !free(p, .8)) continue;
				lay(id, kind, p, scale, rng);
				break;
			}
		}
	}
	for (let slot = 0; slot < (plenty ? NUT_SLOTS : nutsOn(zone)); slot++) {
		const turn = nutTurn(day, slot), nut = turn > 0 && slot < nutsOn(zone) * nutShare(plenty, day, slot, turn) ? nutFrom(land, zone, items, slot, turn, freeUnder(land, zone, items)) : null;
		if (nut && !gone.has(nut.palm.id)) lay(FINDS.nuts + slot, "coconut", nut.at, 1.45, nut.rng);
	}
	const palms = items.filter(({ kind }) => kind === "palm"), litter = Math.min(FRONDS.most, Math.round(palms.length * FRONDS.share));
	for (let slot = 0; slot < litter; slot++) {
		const rng = createRng(land.seed * 71 + zone * 3917 + frondTurn(day, slot) * 12289 + slot);
		for (let attempt = 0; attempt < 60; attempt++) {
			const palm = palms[Math.floor(rng() * palms.length)], angle = rng() * Math.PI * 2, away = palm.radius + 1.1 + rng() * 1.6, at = {
				x: palm.x + Math.sin(angle) * away,
				z: palm.z + Math.cos(angle) * away
			};
			if (!free(at, .5)) continue;
			if (!gone.has(palm.id)) lay(FINDS.fronds + slot, "fallenFrond", at, 1, rng);
			break;
		}
	}
	/** Liana zwisa z losowego drzewa, które jeszcze stoi, a bambus wyrasta na wolnej ziemi. Miejsce zależy tylko od numeru, więc nie zmienia się do ścięcia. */
	const sprout = (id, kind) => {
		const rng = createRng(land.seed * 83 + zone * 5471 + id * 131);
		if (kind === "vine") {
			const trees = items.filter((o) => o.kind === "tree");
			for (let attempt = 0; attempt < 200 && trees.length; attempt++) {
				const tree = trees[Math.floor(rng() * trees.length)], turn = rng() * Math.PI * 2, scale = 1 + rng() * .2, arm = VINE_ARM * scale, at = {
					x: tree.x + Math.sin(turn) * arm,
					z: tree.z + Math.cos(turn) * arm
				};
				if (gone.has(tree.id) || land.heightAt(at.x, at.z) < .3 || items.some((o) => o !== tree && (o.kind === "tree" || o.kind === "vine" || o.kind === "treeSnake" || o.radius > 0) && Math.hypot(o.x - at.x, o.z - at.z) < o.radius + 1.8)) continue;
				lay(id, kind, at, scale, rng, turn);
				return;
			}
			return;
		}
		for (let attempt = 0; attempt < 400; attempt++) {
			const p = {
				x: center.x + (rng() * 2 - 1) * CORNER,
				z: center.z + (rng() * 2 - 1) * CORNER
			};
			if (land.shoreAt(p.x, p.z) <= 24 || !open(p, 1.6)) continue;
			lay(id, kind, p, 1 + rng() * .3, rng, void 0, kind === "bambooClump" ? .55 : kind === "agavePlant" ? .3 : .15);
			return;
		}
	};
	const { boulders, sinks, gone: buried } = ERUPTION;
	for (const { id: turn, day: fell } of eruptions) {
		const age = day - fell;
		if (age >= buried) continue;
		for (let i = 0; i < boulders.find(({ within }) => fromCrater(center) < within).count; i++) {
			const id = FINDS.rocks + turn * ROCKS.each + i, rng = createRng(land.seed * 79 + zone * 4337 + fell * 90001 + id);
			for (let attempt = 0; attempt < 400; attempt++) {
				const p = {
					x: center.x + (rng() * 2 - 1) * CORNER,
					z: center.z + (rng() * 2 - 1) * CORNER
				};
				if (land.shoreAt(p.x, p.z) <= 14 || !open(p, 2.2)) continue;
				const scale = .9 + rng() * .6;
				lay(id, "fallenObsidian", p, scale, rng, void 0, .9 * scale);
				const rock = found.at(-1);
				rock.y -= Math.max(0, (age - sinks) / (buried - sinks)) * 1.15 * scale;
				rock.tint = Math.min(1, age / buried);
				break;
			}
		}
	}
	for (const one of sprouts) if (one.zone === zone) sprout(one.id, one.kind);
	return found;
}
/** Ile kokosów rośnie naraz na heksie. W dżungli i na wzgórzach rosną owoce, więc kokosów prawie tam nie ma. */
var nutsOn = (zone) => {
	const { rich, biome } = zones[zone];
	return rich === "food" ? NUTS.most : biomes[biome].lush ? 1 : NUTS.usual;
};
/** Z której palmy pochodzi kokos i gdzie pod nią spadnie. */
function nutFrom(land, zone, items, slot, turn, free) {
	const palms = items.filter(({ kind }) => kind === "palm"), rng = createRng(land.seed * 89 + zone * 6151 + turn * 15485 + slot);
	for (let attempt = 0; attempt < 60 && palms.length; attempt++) {
		const palm = palms[Math.floor(rng() * palms.length)], angle = rng() * Math.PI * 2, away = palm.radius + .9 + rng() * 1.8, at = {
			x: palm.x + Math.sin(angle) * away,
			z: palm.z + Math.cos(angle) * away
		};
		if (land.shoreAt(at.x, at.z) <= 60 && free(at)) return {
			palm,
			at,
			rng
		};
	}
	return null;
}
/** Odmiany palmy: wysokość i wygięcie pnia przed przeskalowaniem. */
var PALMS = [{
	height: 3.4,
	bend: .9,
	seed: 1
}, {
	height: 4.1,
	bend: .45,
	seed: 2
}];
/** Środek korony palmy. */
function crownOf({ id, x, y, z, turn, scale }) {
	const { height, bend } = PALMS[id % PALMS.length];
	return {
		x: x + Math.cos(turn) * bend * scale,
		y: y + height * scale - .05,
		z: z - Math.sin(turn) * bend * scale
	};
}
/** Kokosy, które widać teraz na palmach: zielone się trzymają, a brązowe można strącić. */
function hangingOn(land, zone, items, day, gone = /* @__PURE__ */ new Set(), plenty) {
	return Array.from({ length: plenty ? NUT_SLOTS : nutsOn(zone) }, (_, slot) => slot).filter((slot) => slot < nutsOn(zone) * nutShare(plenty, day, slot, nutTurn(day, slot) + 1)).flatMap((slot) => {
		const look = nutState(day, slot), id = worldId(zone, FINDS.hung + slot);
		const nut = look && !gone.has(id) ? nutFrom(land, zone, items, slot, nutTurn(day, slot) + 1, freeUnder(land, zone, items)) : null;
		if (!nut || gone.has(nut.palm.id)) return [];
		const crown = crownOf(nut.palm), angle = slot * 2.4, out = .17 * nut.palm.scale;
		return [{
			id,
			palm: nut.palm,
			ripe: look === "ripe",
			x: crown.x + Math.sin(angle) * out,
			y: crown.y - .16 * nut.palm.scale,
			z: crown.z + Math.cos(angle) * out
		}];
	});
}
// src/together/isle.ts
/** Budowle, które można już stawiać razem, i ich promienie. Domy, tratwy i skrzynie dojdą w następnych etapach. */
var footprints = {
	campfire: .75,
	fireRing: .75,
	spit: .75,
	shelter: 1.8,
	workshop: 1.1
};
var isTogether = (id) => {
	const { result } = recipes[id];
	return result.kind === "item" || result.kind === "building" && result.id in footprints;
};
var same = (a, b) => a === b || a.length === b.length && a.every((id, i) => id === b[i]);
function createIsle(seed) {
	const layout = rollLayout(seed);
	placeIslands(layout);
	const land = createLand(seed), walker = createWalker(land, []), settled = /* @__PURE__ */ new Map();
	const blocksOf = (state) => [...state.stores.map(({ kind, x, z }) => ({
		x,
		z,
		radius: stores[kind].size,
		store: true
	})), ...state.buildings.map(({ id, x, z }) => ({
		x,
		z,
		radius: footprints[id] ?? 1
	}))];
	const refind = (zone, state) => {
		const here = settled.get(zone), taken = new Set((state.gathered[zone] ?? []).map((id) => worldId(zone, id))), blocks = blocksOf(state);
		const next = findsOn(land, zone, here.fixed, state, taken).filter((one) => !taken.has(one.id) && !(one.kind === "bambooClump" && blocks.some((o) => Math.hypot(o.x - one.x, o.z - one.z) < o.radius + 2)));
		walker.swap(here.loose, next);
		settled.set(zone, {
			...here,
			loose: next,
			nuts: hangingOn(land, zone, here.fixed, state.day, taken, state.plenty)
		});
	};
	const isDry = ({ x, z }) => land.heightAt(x, z) > (land.waterAt?.(x, z) ?? 0) + WADE_DEPTH;
	const wades = (p) => walker.footing(p) > (land.waterAt?.(p.x, p.z) ?? 0) + WADE_DEPTH + .05;
	const around = {
		ground: (x, z) => walker.footing({
			x,
			z
		}),
		solid: (x, y, z) => walker.stopsShot(x, y, z)
	};
	const isle = {
		land,
		walker,
		settled,
		use: () => placeIslands(layout),
		settle(zone, state, items = scatterField(land, zone)) {
			if (settled.has(zone)) return false;
			walker.add(items);
			for (const id of state.gathered[zone] ?? []) walker.remove(worldId(zone, id));
			settled.set(zone, {
				fixed: items,
				loose: [],
				nuts: []
			});
			refind(zone, state);
			return true;
		},
		settleAround: (p, state) => zones.map((_, zone) => zone).filter((zone) => !settled.has(zone) && depthInZone(zone, p) > -75 && isle.settle(zone, state)),
		sync(before, now) {
			const removed = [], restored = [], moved = [];
			if (before.buildings !== now.buildings || before.stores !== now.stores) walker.setBlocks(blocksOf(now));
			const stirred = before.day !== now.day || before.storms !== now.storms || before.sprouts.length !== now.sprouts.length || before.sprouted !== now.sprouted;
			for (const zone of settled.keys()) {
				const old = before.gathered[zone] ?? [], next = now.gathered[zone] ?? [];
				const changed = !same(old, next);
				if (changed) {
					const was = new Set(old), is = new Set(next);
					removed.push(...next.filter((id) => !was.has(id)).map((id) => worldId(zone, id)));
					restored.push(...old.filter((id) => !is.has(id)).map((id) => worldId(zone, id)));
				}
				if (changed || stirred) moved.push(zone);
			}
			for (const id of removed) walker.remove(id);
			if (restored.length) walker.restore(restored);
			for (const zone of moved) refind(zone, now);
			return {
				removed,
				restored,
				moved
			};
		},
		find(id) {
			const here = settled.get(zoneOf(id));
			return here ? here.loose.find((one) => one.id === id) ?? here.fixed.find((one) => one.id === id) ?? null : null;
		},
		step(from, way, seconds) {
			let at = from;
			for (let left = seconds; left > 1e-6; left -= .05) {
				const next = walker.step(at, way, Math.min(left, .05));
				if (!wades(next)) break;
				at = next;
			}
			return at;
		},
		node(item, from) {
			const node = {
				id: idInZone(item.id),
				zone: zoneOf(item.id),
				kind: item.kind,
				at: {
					x: item.x,
					z: item.z,
					turn: item.turn
				}
			};
			if (!gatherNodes[item.kind].spills) return node;
			const here = settled.get(node.zone), palm = item.kind === "palm";
			const ripe = palm ? here?.nuts.filter((nut) => nut.palm.id === item.id && nut.ripe) ?? [] : [], lying = palm ? here?.loose.filter((o) => o.kind === "coconut" && Math.hypot(o.x - item.x, o.z - item.z) < item.radius + 2.8) ?? [] : [];
			const landing = landingsOf(item, from, around, isDry);
			return {
				...node,
				nuts: [...ripe, ...lying].map(({ id }) => idInZone(id)),
				lands: (id, index) => (id === "coconut" ? lying[index - ripe.length] : void 0) ?? landing(id, index)
			};
		},
		inReach: (item, from, slack = 0) => Math.hypot(item.x - from.x, item.z - from.z) <= item.radius + REACH + slack
	};
	return isle;
}
/** Droga z miejsca do miejsca, w krokach takich jak na telefonie. */
function towards(isle, from, to) {
	const away = Math.hypot(to.x - from.x, to.z - from.z);
	return away < .001 ? from : isle.step(from, {
		x: (to.x - from.x) / away,
		z: (to.z - from.z) / away
	}, away / 4);
}
/** Co morze wyrzuca razem z nowym rozbitkiem: szczątki łodzi i trochę jedzenia, dla każdego, kto je znajdzie. Pierwsze leżą tuż obok, żeby od razu je zauważył. */
var wreckage = [
	["coconut", 2],
	["coconut", 1],
	["cannedFood", 1],
	["plank", 2],
	["stick", 3]
];
function washAshore(isle, at, nth) {
	return wreckage.flatMap(([itemId, quantity], i) => {
		for (let attempt = 0; attempt < 40; attempt++) {
			const turn = i * 1.26 + nth * .6 + attempt * 2.4, away = i === 0 && attempt < 12 ? 1.3 : 3 + (i * 7 + attempt * 3) % 5, x = at.x + Math.sin(turn) * away, z = at.z + Math.cos(turn) * away;
			if (isle.land.heightAt(x, z) < .15 || isle.walker.stopsShot(x, isle.land.heightAt(x, z) + .2, z)) continue;
			return [{
				itemId,
				quantity,
				site: null,
				x,
				y: isle.land.heightAt(x, z),
				z,
				turn
			}];
		}
		return [{
			itemId,
			quantity,
			site: null,
			x: at.x,
			y: isle.walker.footing(at),
			z: at.z
		}];
	});
}
/** Rozbitkowie budzą się na plaży obok siebie. */
var startOf = (isle, zone, nth) => {
	const { start } = isle.land.fields[zone];
	return isle.walker.arrival({
		x: start.x + nth * 1.8,
		z: start.z
	});
};
// src/together/room.ts
/** Zapas na opóźnienia w sieci: tyle sekund ruchu może przyjść naraz. */
var BURST = 1.2;
var SLACK = 1.12;
var STRAY = .9;
/** Opóźnienie sieci sprawia, że gracz jest już trochę dalej, niż widzi serwer. */
var REACH_SLACK = .8;
/** Co tyle sekund zasady liczą upływ czasu. */
var BEAT = 1;
function createRoom(code, seed, newKey) {
	const { volcano: _asleep, ...started } = newGame(seed), fresh = {
		...started,
		inventory: [],
		castaways: 1,
		plenty: [1]
	};
	const isle = createIsle(seed), players = [];
	let shared = Object.fromEntries(Object.entries(fresh).filter(([key]) => !isOwn(key))), beat = 0, stale = true;
	const ownOf = (state) => Object.fromEntries(OWN.filter((key) => state[key] !== void 0).map((key) => [key, state[key]]));
	const view = (one, common = shared) => ({
		...common,
		...one.own
	});
	const common = () => shared;
	const live = () => players.filter(({ send }) => send);
	/** Przyjmuje wynik zasad: własne rzeczy gracza osobno, a wspólne osobno. */
	const accept = (one, { state, events }, sharedToo = true) => {
		one.own = ownOf(state);
		if (sharedToo) {
			const before = common();
			shared = Object.fromEntries(Object.entries(state).filter(([key]) => !isOwn(key)));
			isle.sync(before, common());
		}
		stale = true;
		if (events.length) one.send?.({
			t: "events",
			list: events
		});
		if (state.status !== "playing") revive(one);
	};
	/** Po śmierci ta sama osoba budzi się na plaży, a jej rzeczy zostają tam, gdzie zginęła. Czas dla drugiej osoby się nie zmienia. */
	const revive = (one) => {
		const state = view(one), { day, minute } = state, at = state.position ?? startOf(isle, 0, one.id);
		stopWork(one);
		const next = nextCastaway(state, {
			zone: zoneUnder(at),
			x: at.x,
			z: at.z,
			turn: 0
		});
		one.own = {
			...ownOf(next),
			look: one.look,
			inventory: [],
			position: startOf(isle, 0, one.id)
		};
		const before = common();
		shared = {
			...shared,
			stores: next.stores,
			day,
			minute
		};
		isle.sync(before, common());
		const { x, z } = one.own.position;
		one.send?.({
			t: "pull",
			x,
			z
		});
	};
	const stopWork = (one) => {
		if (!one.work) return;
		one.work = null;
		one.send?.({ t: "rest" });
	};
	const reject = (result) => result.events.find((e) => e.type === "actionRejected");
	const begin = (one, text, work, job, at, run) => {
		const first = run(), problem = reject(first);
		if (problem) return void one.send?.({
			t: "events",
			list: [problem]
		});
		const seconds = jobSeconds(work);
		one.work = {
			text,
			job,
			at: {
				x: at.x,
				z: at.z
			},
			left: seconds,
			run
		};
		one.send?.({
			t: "work",
			text,
			seconds,
			job,
			x: at.x,
			z: at.z
		});
	};
	const instant = (one, result) => accept(one, result);
	const doWish = (one, wish) => {
		if (wish.t === "stop") return stopWork(one);
		if (one.work) return;
		const now = () => view(one), here = () => one.own.position;
		switch (wish.t) {
			case "gather": {
				const { id } = wish, item = isle.find(id);
				const present = () => item !== null && !(common().gathered[zoneOf(id)] ?? []).includes(idInZone(id)) && isle.inReach(item, here(), REACH_SLACK);
				if (!item || !present()) return;
				if (item.kind === "water") return begin(one, "Pijesz…", WORK.drink, null, item, () => drink(now()));
				if (!isNode(item)) return;
				const { action, name, work, needs } = gatherNodes[item.kind], job = treeKinds.has(item.kind) ? "axe" : needs === "pickaxe" || needs === "shovel" ? needs : null;
				return begin(one, `${action}: ${name}`, work, job, item, () => present() ? gather(now(), isle.node(item, here())) : {
					state: now(),
					events: [{
						type: "actionRejected",
						reason: "alreadyGathered"
					}]
				});
			}
			case "craft": {
				const { recipe, turn } = wish, { result } = recipes[recipe], way = {
					x: Math.sin(turn),
					z: Math.cos(turn)
				};
				if (!isTogether(recipe)) return;
				const radius = result.kind === "building" ? footprints[result.id] ?? 1 : 0;
				const place = () => {
					if (result.kind === "item" || recipes[recipe].upgrades) return void 0;
					const spot = isle.walker.clearSpot(here(), way, radius);
					return spot && {
						...spot,
						turn: Math.atan2(here().x - spot.x, here().z - spot.z)
					};
				};
				const at = place();
				if (at === null) return void one.send?.({ t: "cramped" });
				return begin(one, result.kind === "item" ? "Pracujesz…" : "Budujesz…", planCraft(now(), recipe).work, result.kind === "item" ? null : "hammer", at ?? {
					x: here().x + way.x,
					z: here().z + way.z
				}, () => craft(now(), recipe, place() ?? void 0, 1, void 0, {
					...here(),
					y: isle.walker.footing(here())
				}));
			}
			case "light": {
				const hearth = common().buildings[wish.index], source = fireSource(now());
				return hearth && begin(one, source === "sticks" ? "Pocierasz patyki…" : "Rozpalasz ogień…", source ? KINDLE.work[source] : 0, null, hearth, () => lightHearth(now(), wish.index));
			}
			case "feed": return instant(one, feedHearth(now(), wish.index, wish.log));
			case "eat": return instant(one, consume(now(), wish.item));
			case "hold": return items[wish.item].hold ? instant(one, hold(now(), one.own.hand === wish.item ? null : wish.item)) : void 0;
			case "drop": {
				const { x, z } = here();
				return instant(one, drop(now(), wish.item, {
					x,
					y: isle.walker.footing(here()),
					z
				}, wish.amount));
			}
			case "pick": {
				const index = laidNear(now(), isle.walker.footing(here()));
				return index >= 0 ? instant(one, pickUp(now(), index)) : void 0;
			}
		}
	};
	const mateOf = (one) => {
		const { position, hand = null, light = 0 } = one.own, { x, z } = position;
		return {
			id: one.id,
			look: one.look,
			x: Math.round(x * 100) / 100,
			z: Math.round(z * 100) / 100,
			hand,
			lit: hand === "torch" && light > 0,
			...one.work && { work: {
				job: one.work.job,
				...one.work.at
			} },
			...!one.send && { away: true }
		};
	};
	/** Wysyła każdemu tylko to, co się zmieniło: wspólne wszystkim, a własne tylko właścicielowi. Swoje miejsce telefon zna sam, a gdy się pomyli, dostaje `pull`. */
	const share = () => {
		if (!stale) return;
		stale = false;
		const texts = new Map(Object.entries(shared).map(([key, value]) => [key, JSON.stringify(value)]));
		for (const one of live()) {
			const now = new Map([...texts, ...Object.entries(one.own).filter(([key, value]) => key !== "position" && value !== void 0).map(([key, value]) => [key, JSON.stringify(value)])]);
			const patch = Object.fromEntries([...now].filter(([key, text]) => one.known.get(key) !== text).map(([key]) => [key, view(one)[key]]));
			const gone = [...one.known.keys()].filter((key) => !now.has(key));
			one.known = now;
			if (Object.keys(patch).length || gone.length) one.send?.({
				t: "state",
				patch,
				...gone.length && { gone }
			});
		}
	};
	const pass = (seconds) => {
		for (const one of live()) one.played[0] += seconds;
		shared = {
			...shared,
			castaways: Math.max(1, players.filter(({ played: [today, yesterday] }) => today + yesterday >= ROOM.counts).length)
		};
		const minutes = seconds * CLOCK.perSecond, before = shared;
		live().forEach((one, nth) => {
			const state = view(one, nth === 0 ? shared : before), pace = one.walked / seconds, running = pace > 4.8;
			accept(one, one.work ? wait(state, minutes, true) : pace > .5 ? walk(state, minutes, running) : wait(state, minutes), nth === 0);
			one.walked = 0;
		});
		if (shared.day !== before.day) for (const one of players) one.played = [0, one.played[0]];
	};
	return {
		code,
		awake: () => live().length,
		view: (id) => view(players[id]),
		join(look, key, send) {
			isle.use();
			let one = players.find((o) => key !== null && o.key === key);
			if (!one) {
				if (players.length >= ROOM.players) return { why: "full" };
				if (players.some((o) => o.look === look)) return { why: "lookTaken" };
				const id = players.length, at = startOf(isle, 0, id);
				one = {
					id,
					key: newKey(),
					look,
					own: {
						...ownOf(fresh),
						inventory: [],
						look,
						heirs: 0,
						position: at
					},
					send: null,
					budget: 0,
					walked: 0,
					strode: 0,
					played: [0, 0],
					work: null,
					known: /* @__PURE__ */ new Map()
				};
				players.push(one);
				isle.settleAround(at, common());
				shared = {
					...shared,
					dropped: [...common().dropped, ...washAshore(isle, at, id)]
				};
				stale = true;
			}
			one.send = send;
			one.work = null;
			const state = view(one);
			one.known = new Map(Object.entries(state).filter(([name, value]) => name !== "position" && value !== void 0).map(([name, value]) => [name, JSON.stringify(value)]));
			send({
				t: "room",
				code,
				key: one.key,
				you: one.id,
				state
			});
			return { id: one.id };
		},
		leave(id, send) {
			const one = players[id];
			if (one?.send !== send) return;
			one.send = null;
			one.work = null;
		},
		move(id, x, z) {
			const one = players[id];
			if (!one?.own.position) return;
			isle.use();
			const from = one.own.position, away = Math.hypot(x - from.x, z - from.z);
			if (away < .01) return;
			const at = !one.work && away <= one.budget ? towards(isle, from, {
				x,
				z
			}) : from;
			if (Math.hypot(x - at.x, z - at.z) > STRAY || one.work && away > .3) one.send?.({
				t: "pull",
				x: at.x,
				z: at.z
			});
			const moved = Math.hypot(at.x - from.x, at.z - from.z);
			if (moved === 0) return;
			one.budget -= moved;
			one.walked += moved;
			one.strode += moved;
			one.own = {
				...one.own,
				position: at
			};
			const zone = zoneUnder(at);
			if (zone !== one.own.zone && depthInZone(zone, at) > 3) accept(one, enterZone(view(one), zone));
			if (one.strode > 6) {
				one.strode = 0;
				isle.settleAround(at, common());
			}
			const hazard = isle.walker.hazardAt(at);
			if (hazard) accept(one, stepOn(view(one), {
				id: idInZone(hazard.id),
				kind: hazard.kind,
				zone: zoneOf(hazard.id)
			}));
		},
		wish(id, wish) {
			const one = players[id];
			if (!one?.own.position) return;
			isle.use();
			doWish(one, wish);
		},
		tick(seconds) {
			if (!live().length) return;
			isle.use();
			for (const one of live()) {
				const pace = 4 * ((one.own.stamina ?? 0) > 0 ? RUN.pace : TIRED_SPEED) * SLACK;
				one.budget = Math.min(one.budget + pace * seconds, pace * BURST);
				if (!one.work) continue;
				one.work.left -= seconds;
				if (one.work.left > 0) continue;
				const { run } = one.work;
				stopWork(one);
				accept(one, run());
			}
			beat += seconds;
			if (beat >= BEAT) {
				pass(beat);
				beat = 0;
			}
			share();
			const list = players.map(mateOf);
			for (const one of live()) one.send?.({
				t: "mates",
				list: list.filter(({ id }) => id !== one.id)
			});
		}
	};
}
// src/together/server.ts
var LIMITS = {
	/** Wyspy trzymane naraz. Jedna zajmuje kilkadziesiąt megabajtów. */
	rooms: 6,
	/** Pusta wyspa czeka na powrót graczy tyle minut. */
	empty: 30,
	/** Wiadomości na sekundę od jednego telefonu. */
	chatter: 40,
	/** Nieudane próby wejścia, po których telefon musi połączyć się od nowa. */
	tries: 5,
	phones: 40,
	bytes: 1024
};
/** Strony, z których wolno się łączyć: gra na GitHubie i próby na własnym komputerze. */
var origins = /^(https:\/\/mrfischoeder\.github\.io|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
function startServer(port, seedOf = () => randomInt$1(1, 2 ** 31)) {
	const rooms = /* @__PURE__ */ new Map();
	const http = createServer((request, response) => {
		response.writeHead(request.url === "/" || request.url === "/zdrowie" ? 200 : 404, { "content-type": "text/plain; charset=utf-8" });
		response.end("Wyspa Rozbitków: serwer działa.");
	});
	const sockets = new import_websocket_server.default({
		server: http,
		maxPayload: LIMITS.bytes,
		verifyClient: ({ origin }) => origins.test(origin ?? "") && sockets.clients.size < LIMITS.phones
	});
	const newCode = () => {
		for (;;) {
			const code = Array.from({ length: ROOM.code }, () => ROOM.letters[randomInt$1(ROOM.letters.length)]).join("");
			if (!rooms.has(code)) return code;
		}
	};
	const drop = (code, why) => {
		console.error(`Wyspa ${code} zatrzymana`, why);
		rooms.delete(code);
	};
	sockets.on("connection", (socket) => {
		let seat = null, tries = 0, heard = 0, alive = true;
		const send = (message) => {
			if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
		};
		const counter = setInterval(() => {
			heard = 0;
		}, 1e3);
		const pulse = setInterval(() => {
			if (!alive) return socket.terminate();
			alive = false;
			socket.ping();
		}, 1e4);
		socket.on("pong", () => {
			alive = true;
		});
		socket.on("error", () => socket.terminate());
		socket.on("message", (data) => {
			if (++heard > LIMITS.chatter) return void (heard > LIMITS.chatter * 4 && socket.terminate());
			const wish = readWish(String(data));
			if (!wish) return;
			if (wish.t !== "join") {
				if (!seat || rooms.get(seat.code)?.room !== seat.room) return;
				try {
					if (wish.t === "at") seat.room.move(seat.id, wish.x, wish.z);
					else seat.room.wish(seat.id, wish);
				} catch (error) {
					drop(seat.code, error);
					socket.close();
				}
				return;
			}
			if (seat) return;
			if (++tries > LIMITS.tries) return socket.terminate();
			const code = wish.code === null ? null : tidyCode(wish.code);
			if (code === null && rooms.size >= LIMITS.rooms) {
				const oldest = [...rooms].filter(([, one]) => one.emptySince !== null).sort(([, a], [, b]) => a.emptySince - b.emptySince)[0];
				if (!oldest) return send({
					t: "no",
					why: "crowded"
				});
				rooms.delete(oldest[0]);
			}
			const name = code ?? newCode(), entry = code === null ? {
				room: createRoom(name, seedOf(), () => randomBytes(18).toString("base64url")),
				emptySince: null
			} : rooms.get(name);
			if (!entry) return send({
				t: "no",
				why: "noRoom"
			});
			const joined = entry.room.join(wish.look, wish.key, send);
			if ("why" in joined) return send({
				t: "no",
				why: joined.why
			});
			rooms.set(name, entry);
			entry.emptySince = null;
			seat = {
				code: name,
				room: entry.room,
				id: joined.id
			};
		});
		socket.on("close", () => {
			clearInterval(counter);
			clearInterval(pulse);
			if (!seat) return;
			seat.room.leave(seat.id, send);
			const entry = rooms.get(seat.code);
			if (entry?.room === seat.room && seat.room.awake() === 0) entry.emptySince = Date.now();
		});
	});
	let last = performance.now();
	const clock = setInterval(() => {
		const now = performance.now(), seconds = Math.min(1, (now - last) / 1e3);
		last = now;
		for (const [code, { room, emptySince }] of rooms) {
			if (emptySince !== null && Date.now() - emptySince > LIMITS.empty * 6e4) {
				rooms.delete(code);
				continue;
			}
			try {
				room.tick(seconds);
			} catch (error) {
				drop(code, error);
			}
		}
	}, 1e3 / ROOM.rate);
	http.listen(port, () => console.log(`Serwer wspólnej wyspy słucha na porcie ${port}`));
	return { close() {
		clearInterval(clock);
		for (const one of sockets.clients) one.terminate();
		sockets.close();
		http.close();
	} };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) startServer(Number(process.env.PORT) || 4180, process.env.SEED ? () => Number(process.env.SEED) : void 0);
export { startServer };
