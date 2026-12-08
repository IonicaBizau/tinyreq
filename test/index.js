// Dependencies
const Assert = require("assert")
    , TinyReq = require("../lib")

// http
it("should support http requests", cb => {
    TinyReq("http://example.com/", (err, body) => {
        Assert.equal(err, null)
        Assert.equal(!!/this domain/gi.test(body), true)
        cb()
    })
})

// http
it("should support promises", cb => {
    TinyReq("http://example.com/").then(body => {
        Assert.equal(!!/this domain/gi.test(body), true)
        cb()
    }).catch(err => {
        cb(err)
    })
})

// https
it("should support https requests", cb => {
    TinyReq("https://example.com", (err, body) => {
        Assert.equal(err, null)
        Assert.equal(!!/this domain/gi.test(body), true)
        cb()
    })
})

// https
it("should support gzipped results", cb => {
    TinyReq("http://htmlcolorcodes.com/color-chart/flat-design-color-chart/", (err, body) => {
        Assert.equal(err, null)
        Assert.equal(!!/flat design/gi.test(body), true)
        cb()
    })
})

// Piping
it("should support piping and no callback", cb => {

    let str = TinyReq("http://example.com")
      , body = ""


    str.on("error", e => {
        cb(e)
    })

    str.on("data", chunk => {
        body += chunk.toString()
    })

    str.on("end", chunk => {
        Assert.equal(!!/this domain/gi.test(body), true)
        cb()
    })
})

// Nested POST data
it("should support nested objects in POST data", cb => {
    const server = require("http").createServer((req, res) => {
        let body = ""
        req.on("data", c => body += c).on("end", () => res.end(body))
    }).listen(0, () => {
        TinyReq({
            url: `http://localhost:${server.address().port}/`
          , data: {
                someKey: 0
              , someObj: { someOtherKey: "test" }
              , list: [1, 2]
            }
        }, (err, body) => {
            server.close()
            Assert.equal(err, null)
            Assert.equal(decodeURIComponent(body), "someKey=0&someObj[someOtherKey]=test&list=1&list=2")
            cb()
        })
    })
})
