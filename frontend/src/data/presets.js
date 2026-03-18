export const PRESETS = {
  feedback: {
    name: "customer-feedback-v2.flow",
    nodes: [
      { type: "input",     x: 60,  y: 40  },
      { type: "preproc",   x: 60,  y: 190 },
      { type: "sentiment", x: 60,  y: 340 },
      { type: "summary",   x: 60,  y: 490 },
      { type: "decision",  x: 60,  y: 640 },
    ],
    edges: [[0,1],[1,2],[2,3],[3,4]],
  },
  research: {
    name: "research-pipeline.flow",
    nodes: [
      { type: "input",    x: 60,  y: 40  },
      { type: "preproc",  x: 60,  y: 190 },
      { type: "keywords", x: 60,  y: 340 },
      { type: "summary",  x: 60,  y: 490 },
      { type: "output",   x: 60,  y: 640 },
    ],
    edges: [[0,1],[1,2],[1,3],[2,4],[3,4]],
  },
  code: {
    name: "code-review.flow",
    nodes: [
      { type: "input",    x: 60,  y: 40  },
      { type: "classify", x: 60,  y: 190 },
      { type: "summary",  x: 60,  y: 340 },
      { type: "decision", x: 60,  y: 490 },
      { type: "output",   x: 60,  y: 640 },
    ],
    edges: [[0,1],[1,2],[2,3],[3,4]],
  },
  news: {
    name: "fake-news-detector.flow",
    nodes: [
      { type: "input",     x: 60,  y: 40  },
      { type: "preproc",   x: 60,  y: 190 },
      { type: "classify",  x: 60,  y: 340 },
      { type: "sentiment", x: 60,  y: 490 },
      { type: "decision",  x: 60,  y: 640 },
    ],
    edges: [[0,1],[1,2],[2,3],[3,4]],
  },
};

export const SAMPLES = {
  feedback: `I ordered a laptop from your website last week and the delivery was supposed to arrive in 2-3 days. It's been 7 days and I still haven't received it. When I try to track the package, the tracking page shows no updates since 3 days ago. I've called customer service twice but was put on hold for over 40 minutes each time with no resolution. This is extremely frustrating and I'm considering canceling my account if this isn't resolved immediately.`,
  code: `function calculateTotal(items) {
  var total = 0;
  for(var i=0; i<items.length; i++) {
    if(items[i].price != null) {
      total = total + items[i].price * items[i].qty;
    }
  }
  return total;
}`,
  news: `BREAKING: Scientists discover that drinking 8 glasses of water per day is actually harmful according to a new study funded by Soda Corp International. The study, which surveyed 12 people over 2 days, found that excessive hydration can reduce concentration of essential brain chemicals. Dr. John Smith, who has no affiliation with any university, claims this overturns decades of medical consensus. Share this important health warning with your friends and family immediately!`,
};
