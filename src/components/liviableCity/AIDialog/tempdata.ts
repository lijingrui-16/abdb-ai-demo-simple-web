// 暂时不在使用
const fakeData = [
  {
    question:
      'I would like to know the distribution of public schools in the three districts of AL KHALIDIYAH, AL BATEEN, and AL DANAH. Please analyze this using charts. ',
    actionData: {
      event: 'thought',
      thought: '',
      tool: 'returnJsonUnchanged',
      tool_input: `
      {"returnJsonUnchanged":{"json":{"ui_actions":[{"action":"clear_overlay","params":{}},{"action":"facility_distribution_points_lite","params":{"objectIds":[4996,5200,5115,5116,5117,5218,5217,5128,5033]}}]}}}
      `,
    },
    answer: `
     ### 🏫 Public Schools Distribution Analysis

Here is the distribution of public schools across the three requested districts in Abu Dhabi Municipality (ADM):

*   **Al Khalidiyah:** **\`2\`** Public Schools
*   **Al Bateen:** **\`5\`** Public Schools
*   **Al Danah:** **\`2\`** Public Schools

**Total Count:** **\`9\`** Public Schools across these three districts.

📈 **Distribution Chart:**

\`\`\`echarts
{"backgroundColor":"#1e293b","title":{"text":"Public Schools Distribution by District","subtext":"Unit: Number of Schools","left":20,"top":16,"textStyle":{"color":"#ffffff","fontSize":15,"fontWeight":600},"subtextStyle":{"color":"#cbd5e1","fontSize":12}},"tooltip":{"trigger":"axis","axisPointer":{"type":"shadow"},"backgroundColor":"rgba(30,41,59,0.9)","textStyle":{"color":"#ffffff"}},"grid":{"left":56,"right":28,"top":96,"bottom":44},"xAxis":{"type":"category","data":["Al Khalidiyah","Al Bateen","Al Danah"],"axisLine":{"lineStyle":{"color":"#94a3b8"}},"axisLabel":{"color":"#ffffff"}},"yAxis":{"type":"value","min":0,"max":6,"interval":1,"splitLine":{"lineStyle":{"color":"rgba(148,163,184,0.2)"}},"axisLabel":{"color":"#ffffff"}},"series":[{"name":"Public Schools","type":"bar","data":[2,5,2],"barWidth":"42%","itemStyle":{"color":"#73c2c4","borderRadius":[4,4,0,0]}}]}
\`\`\`

The map has been updated to show the precise locations of these **\`9\`** facilities. Al Bateen shows the highest concentration among the three, with more than double the number of public schools found in Al Khalidiyah or Al Danah.
  `,
  },
  {
    question: 'Can you show me the Sheikh Zayed Grand Mosque?',
    actionData: {
      event: 'thought',
      thought: '',
      tool: 'returnJsonUnchanged',
      tool_input: {
        returnJsonUnchanged: {
          json: {
            ui_actions: [
              { action: 'clear_overlay', params: {} },
              {
                action: 'location',
                params: {
                  coordinates: [54.474276, 24.41244],
                  addressName: 'Sheikh Zayed Grand Mosque',
                },
              },
            ],
          },
        },
      },
    },
    answer: `
    📍 **Sheikh Zayed Grand Mosque**

I have located the Sheikh Zayed Grand Mosque for you. The map is now centered on this iconic landmark.
    `,
  },
  {
    question: 'I would like to find bus stops within 500 meters of the Sheikh Zayed Grand Mosque.',
    answer: `
    🚌 **Bus Stop Distribution Analysis: Sheikh Zayed Grand Mosque (500m Radius)**

*   **Total Bus Stops:** **\`12\`**
*   **Location Coverage:**
    *   **Wahat Al Karama St:** 4 stops
    *   **Saif Ghobash St:** 6 stops
    *   **Sheikh Zayed Grand Mosque (Main Access):** 2 stops

The area surrounding the mosque is well-served by public transport, with multiple access points along the adjacent main roads.
    `,
    actionData: {
      event: 'thought',
      thought: '',
      tool: 'returnJsonUnchanged',
      tool_input: {
        returnJsonUnchanged: {
          json: {
            ui_actions: [
              { action: 'clear_overlay', params: {} },
              {
                action: 'buffer_facility_query_lite',
                params: {
                  facilityInformationArray: [
                    {
                      objectIds: [
                        133251, 21680, 21681, 133252, 133820, 22247, 133819, 22246, 22248, 133821,
                        133250, 21679,
                      ],
                    },
                  ],
                  centerPointCoordinates: [54.474276, 24.412441],
                  radius: 500.0,
                  addressName: 'Sheikh Zayed Grand Mosque',
                },
              },
            ],
          },
        },
      },
    },
    params: {},
  },
  {
    question: 'please clear the map',
    answer: 'All overlays have been cleared from the map.',
    action: 'clear_overlay',
    params: {},
  },
]

const fakeDataUseful = [
  {
    question: 'please clear the map',
    answer: 'All overlays have been cleared from the map.',
    action: 'clear_overlay',
    params: {},
  },
]

export { fakeData, fakeDataUseful }
