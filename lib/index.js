"use strict"

const http = require('follow-redirects').http
    , https = require('follow-redirects').https
    , ul = require("ul")
    , url = require("url")
    , queryString = require("querystring")
    , events = require("events")
    , EventEmitter = events.EventEmitter
    , assured = require("assured")
    , noop = require("noop6")
    , zlib = require("zlib")

const isPlainObject = value => value !== null && typeof value === "object" && value.constructor === Object

/*!
 * stringifyData
 * Stringifies the POST data, encoding nested objects (and arrays of objects)
 * using the bracket notation (e.g. `foo[bar]=baz`).
 *
 * @param {Object} data The data to stringify.
 * @param {String} prefix The key prefix (used internally).
 * @return {String} The stringified data.
 */
function stringifyData (data, prefix) {
    return Object.keys(data).map(key => {
        let value = data[key]
          , fullKey = prefix ? `${prefix}[${key}]` : key

        if (isPlainObject(value) || (Array.isArray(value) && value.some(isPlainObject))) {
            return stringifyData(value, fullKey)
        }

        return queryString.stringify({ [fullKey]: value })
    }).filter(Boolean).join("&")
}

/**
 * tinyreq
 * Creates http(s) requests.
 *
 * @name tinyreq
 * @function
 * @param {String|Object} options A string being the request url or an object containing the following fields:
 *
 *  - `url` (String): The request url.
 *  - `method` (String): The request method.
 *  - `data` (Object): The request POST data.
 *  - `encoding` (String): The response encoding type.
 *  - `data_encoding` (String): The request encoding type.
 *
 * @param {Function} callback The callback function called (with `error` and `data` parameters).
 * @return {EventEmitter} An event emitter you can use for listening for the `data`, `error` and `end` events.
 */
module.exports = function tinyreq (options, callback) {

    // Handle options as string
    if (typeof options === "string") {
        options = {
            url: options
        }
    }

    // Merge options
    options = ul.deepMerge(options, ul.clone(url.parse(options.url)), {
        method: options.method
              ? options.method
              : options.data
                ? "POST" : "GET"
      , headers: {}
      , encoding: "utf8"
    })

    let _done = false

    // Unique callback
    let opt_callback = assured((err, data, res) => {
        if (_done) { return }
        _done = true
        if (typeof callback !== "function")  { return }
        callback(err, data, res)
    })

    // Handle post data
    if (options.data && options.data.constructor === Object) {
        options.data = stringifyData(options.data)
    }

    if (typeof options.data === "string") {
        options.headers["Content-Length"] = Buffer.byteLength(options.data)
    }

    let str = new EventEmitter()

    // Create the request
    let request = (options.protocol === "http:" ? http : https).request(options, res => {
        let body = []
          , bodyLength = 0


        const isGzipped = res.headers["content-encoding"] === "gzip"

        let resStream = res
        if (isGzipped) {
            resStream = res.pipe(zlib.createGunzip())
        } else {
            options.encoding && res.setEncoding(options.encoding)
        }

        if (typeof callback === "function") {
            resStream.on("data", data => {
                body.push(data)
                bodyLength += data.length
            })
        }

        resStream.on("data", data => {
            str.emit("data", data)
        }).on("error", e => {
            str.emit("error", e)
            opt_callback(e, null, res)
        }).on("end", () => {
            str.emit("end")
            body = options.encoding === null || options.encoding === "buffer" ? Buffer.concat(body, bodyLength) : body.join("")
            opt_callback(null, body, res)
        })
    }).on("error", e => {
        opt_callback(e, null, null)
    })


    // Handle post data
    if (options.data) {
        request.write(options.data, options.data_encoding)
    }

    request.end()
    str.then = fn => {
        callback = callback || noop
        return opt_callback._.then(fn)
    }
    str.catch = opt_callback._.catch.bind(opt_callback._)
    return str
}
