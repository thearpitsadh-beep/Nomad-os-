import { GoogleGenAI, Type } from "@google/genai";

function getAI(customKey?: string) {
  const key = customKey || process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Gemini API key is missing. Please provide one.");
  return new GoogleGenAI({ apiKey: key });
}

const itinerarySchema = {
  type: Type.OBJECT,
  properties: {
    destination: { type: Type.STRING, description: "The normalized name of the destination." },
    title: { type: Type.STRING, description: "A catchy title for the trip." },
    summary: { type: Type.STRING, description: "A short, exciting summary of what to expect." },
    budgetEstimate: { type: Type.STRING, description: "Estimated total budget based on preferences." },
    packingTips: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "2-3 essential packing tips."
    },
    days: {
      type: Type.ARRAY,
      description: "The daily itinerary.",
      items: {
        type: Type.OBJECT,
        properties: {
          dayNumber: { type: Type.INTEGER, description: "The day number (e.g., 1, 2)." },
          theme: { type: Type.STRING, description: "A theme for the day (e.g., 'Historical Wonders')." },
          activities: {
            type: Type.ARRAY,
            description: "List of activities for the day.",
            items: {
              type: Type.OBJECT,
              properties: {
                time: { type: Type.STRING, description: "Time of day (e.g., 'Morning', '09:00 AM')." },
                title: { type: Type.STRING, description: "Activity title." },
                description: { type: Type.STRING, description: "Brief description of why it's great." },
                location: { type: Type.STRING, description: "Specific location or neighborhood." },
                costEstimate: { type: Type.STRING, description: "Estimated cost or 'Free'." }
              },
              required: ["time", "title", "description", "location", "costEstimate"]
            }
          }
        },
        required: ["dayNumber", "theme", "activities"]
      }
    }
  },
  required: ["destination", "title", "summary", "budgetEstimate", "packingTips", "days"]
};

export async function generateItinerary(
  details: {
    destination: string;
    duration: string;
    budget: string;
    travelers: string;
    pace: string;
    preferences: string;
  },
  onProgress?: (message: string) => void,
  apiKey?: string
) {
  const ai = getAI(apiKey);
  // 1. The Scout (Tool Caller)
  if (onProgress) onProgress("Scout Agent: Searching live flights, hotels, and weather...");
  
  const scoutPrompt = `Search the web to fetch live information for a trip to ${details.destination}.
Find current weather forecasts, any active travel alerts or disruptions, and general current pricing trends for flights and hotels for a ${details.budget} budget.
Summarize the findings concisely for trip planning.`;

  const scoutResponse = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: scoutPrompt,
    config: {
      tools: [{ googleSearch: {} }],
      temperature: 0.3,
    },
  });

  const scoutData = scoutResponse.text;

  // 2. The Architect (Planner)
  if (onProgress) onProgress("Architect Agent: Designing the skeleton itinerary...");

  const architectPrompt = `You are the Architect Planner. Build a highly personalized and realistic itinerary skeleton.
  
User Request:
Destination: ${details.destination}
Duration: ${details.duration} days
Budget Level: ${details.budget}
Pace: ${details.pace}
Travelers: ${details.travelers}
Special Preferences/Constraints: ${details.preferences}

Live Grounding Data (from Scout Agent):
${scoutData}

Ensure the itinerary matches the duration strictly. Provide specific, real-world locations and realistic estimates that respect the live data (weather, pricing, etc).`;

  const architectResponse = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: architectPrompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: itinerarySchema,
      temperature: 0.7,
    },
  });

  let itinerary = JSON.parse(architectResponse.text || "{}");

  // 3. The Reality Checker (Constraint Agent)
  if (onProgress) onProgress("Reality Checker Agent: Verifying constraints and constraints...");

  const constraintPrompt = `You are the Reality Checker agent. Evaluate if this proposed itinerary is feasible based on the user constraints and live data.
  
User Constraints: Budget: ${details.budget}, Duration: ${details.duration} days, Preferences: ${details.preferences}.
Live Scout Data: ${scoutData}
Proposed Itinerary: ${JSON.stringify(itinerary, null, 2)}

Check if the schedule is too packed, if the budget is overrun by the activities listed, or if weather/alerts conflict with the planned activities (e.g. outdoor hikes during severe rain or flights during storms).
Return a JSON object with 'isFeasible' (boolean) and 'issues' (string, explain what is wrong, or empty if OK).`;

  const checkerResponse = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: constraintPrompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isFeasible: { type: Type.BOOLEAN },
          issues: { type: Type.STRING }
        },
        required: ["isFeasible", "issues"]
      },
      temperature: 0.2,
    },
  });

  const checkResult = JSON.parse(checkerResponse.text || "{}");

  // Re-plan if Reality Checker finds issues
  if (!checkResult.isFeasible && checkResult.issues) {
    if (onProgress) onProgress(`Architect Agent: Refining plan to address issues: ${checkResult.issues}...`);
    
    const replanPrompt = `You are the Architect Planner. Make necessary adjustments to the itinerary based on the Reality Checker's feedback.
    
Reality Checker Issues: ${checkResult.issues}
Previous Itinerary: ${JSON.stringify(itinerary, null, 2)}
Original Constraints - Destination: ${details.destination}, Duration: ${details.duration} days, Budget: ${details.budget}, Preferences: ${details.preferences}.`;

    const replanResponse = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: replanPrompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: itinerarySchema,
        temperature: 0.7,
      },
    });
    
    itinerary = JSON.parse(replanResponse.text || "{}");
  }

  if (onProgress) onProgress("Finalizing details...");
  return itinerary;
}

export async function modifyItinerary(
  currentItinerary: any,
  userRequest: string,
  apiKey?: string
) {
  const ai = getAI(apiKey);
  const prompt = `You are an expert travel planner. Here is the current itinerary:
${JSON.stringify(currentItinerary, null, 2)}

The user has requested the following change: "${userRequest}"

Please provide an UPDATED itinerary that incorporates this change while keeping the rest of the plan cohesive and realistic.`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: itinerarySchema,
      temperature: 0.7,
    },
  });

  return JSON.parse(response.text.trim());
}

export async function generateLocalGuide(destination: string, apiKey?: string) {
  const ai = getAI(apiKey);
  const prompt = `You are a savvy local guide for ${destination}. 
Please provide a very brief JSON output containing:
1. 3 essential local phrases (with pronunciation and meaning).
2. 2 cultural etiquettes or rules tourists must know.
3. The local currency and a quick tip about tipping or payments.

Return exactly this JSON schema:
{
  "phrases": [{ "phrase": string, "pronunciation": string, "meaning": string }],
  "etiquettes": [string],
  "currencyTip": string
}`;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      temperature: 0.4,
    },
  });

  return JSON.parse(response.text?.trim() || "{}");
}
