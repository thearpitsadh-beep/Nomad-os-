/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { MapPin, Calendar, Wallet, Users, Sparkles, Send, Loader2, ArrowRight, Plane, Map, Info, Clock, CheckCircle2, Settings, X, Globe, MessageSquare } from "lucide-react";
import { generateItinerary, modifyItinerary, generateLocalGuide } from "./lib/gemini";

type Step = "landing" | "form" | "generating" | "itinerary";

export default function App() {
  const [step, setStep] = useState<Step>("landing");
  
  const [configApiKey, setConfigApiKey] = useState("");
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("nomad_os_api_key");
    if (saved) setConfigApiKey(saved);
  }, []);

  const saveApiKey = (key: string) => {
    setConfigApiKey(key);
    if (!key) localStorage.removeItem("nomad_os_api_key");
    else localStorage.setItem("nomad_os_api_key", key);
  };
  
  const [formData, setFormData] = useState({
    destination: "",
    duration: "3",
    budget: "Moderate",
    travelers: "Couple",
    pace: "Moderate",
    preferences: ""
  });

  const [itinerary, setItinerary] = useState<any>(null);
  const [isModifying, setIsModifying] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [chatHistory, setChatHistory] = useState<{role: 'user' | 'agent', text: string}[]>([]);
  const [genStatus, setGenStatus] = useState("Initializing Agent Stack...");

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.destination) return;
    setStep("generating");
    setGenStatus("Initializing Agent Stack...");
    try {
      const result = await generateItinerary(formData, (status) => setGenStatus(status), configApiKey || undefined);
      setItinerary(result);
      setStep("itinerary");
    } catch (error) {
      console.error("Error generating itinerary:", error);
      alert("Failed to generate itinerary. Please try again.");
      setStep("form");
    }
  };

  const handleModify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isModifying || !itinerary) return;
    
    setIsModifying(true);
    setChatHistory(prev => [...prev, { role: 'user', text: chatInput }]);
    const currentInput = chatInput;
    setChatInput("");

    try {
      const result = await modifyItinerary(itinerary, currentInput, configApiKey || undefined);
      setItinerary(result);
      setChatHistory(prev => [...prev, { role: 'agent', text: "I've updated your itinerary based on your request!" }]);
    } catch (error) {
      console.error("Error modifying itinerary:", error);
      setChatHistory(prev => [...prev, { role: 'agent', text: "Sorry, I couldn't make that change right now. Please try again." }]);
    } finally {
      setIsModifying(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col font-sans">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 text-brand-600 font-display font-bold text-xl cursor-pointer" onClick={() => setStep("landing")}>
            <Plane className="w-6 h-6" />
            Nomad OS
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setShowSettings(true)} className="p-2 text-gray-500 hover:text-gray-900 rounded-full hover:bg-gray-100 transition-colors">
              <Settings className="w-5 h-5"/>
            </button>
            {step === 'itinerary' && (
              <button 
                onClick={() => setStep("form")}
                className="text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors"
              >
                Start New Plan
              </button>
            )}
          </div>
        </div>
      </header>

      {showSettings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl relative">
            <button onClick={() => setShowSettings(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-900">
              <X className="w-5 h-5"/>
            </button>
            <h2 className="text-2xl font-display font-bold mb-4 flex items-center gap-2">
              <Settings className="text-brand-500 w-6 h-6" /> Settings
            </h2>
            <div className="space-y-4">
              <p className="text-sm text-gray-600">
                Nomad OS runs on Gemini 3.1 Pro. If deploying independently, set your API key here to enable all AI features.
              </p>
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Gemini API Key</label>
                <input 
                  type="password"
                  placeholder="AIza..."
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-brand-500 font-mono text-sm"
                  value={configApiKey}
                  onChange={(e) => saveApiKey(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col relative w-full items-center">
        <AnimatePresence mode="wait">
          {step === "landing" && (
            <LandingStep key="landing" onStart={() => setStep("form")} />
          )}
          {step === "form" && (
            <FormStep 
              key="form" 
              formData={formData} 
              setFormData={setFormData} 
              onSubmit={handleGenerate} 
            />
          )}
          {step === "generating" && (
            <LoadingStep key="generating" status={genStatus} />
          )}
          {step === "itinerary" && itinerary && (
            <ItineraryStep 
              key="itinerary" 
              itinerary={itinerary} 
              chatInput={chatInput}
              setChatInput={setChatInput}
              chatHistory={chatHistory}
              isModifying={isModifying}
              onModify={handleModify}
              configApiKey={configApiKey}
            />
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function LandingStep({ onStart }: { onStart: () => void }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="flex-1 flex items-center justify-center p-6 text-center w-full max-w-3xl mx-auto"
    >
      <div className="space-y-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 text-brand-600 font-medium text-sm">
          <Sparkles className="w-4 h-4" />
          Powered by Gemini 3.1 Pro
        </div>
        <h1 className="text-5xl md:text-7xl font-display font-bold tracking-tight text-gray-900 leading-tight">
          Design your perfect trip <br className="hidden md:block"/> in <span className="text-brand-500">seconds.</span>
        </h1>
        <p className="text-lg md:text-xl text-gray-600 max-w-2xl mx-auto">
          Nomad OS is your personal travel agent. Tell us where you want to go, and let our Experience Engine craft an unforgettable, dynamic itinerary tailored just for you.
        </p>
        <button 
          onClick={onStart}
          className="inline-flex items-center gap-2 px-8 py-4 bg-gray-900 text-white rounded-full font-medium hover:bg-gray-800 transition-all active:scale-95 shadow-lg shadow-gray-200"
        >
          Start Planning <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </motion.div>
  );
}

function FormStep({ formData, setFormData, onSubmit }: any) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="w-full max-w-xl mx-auto p-6 my-12"
    >
      <div className="bg-white p-8 rounded-3xl shadow-xl shadow-gray-100 border border-gray-100">
        <h2 className="text-3xl font-display font-bold mb-6">Where to next?</h2>
        <form onSubmit={onSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 flex items-center gap-2"><MapPin className="w-4 h-4 text-brand-500"/> Destination</label>
            <input 
              required
              type="text" 
              placeholder="e.g. Kyoto, Japan or Amalfi Coast" 
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-brand-500 focus:ring-4 focus:ring-brand-50 transition-all"
              value={formData.destination}
              onChange={e => setFormData({...formData, destination: e.target.value})}
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2"><Calendar className="w-4 h-4 text-brand-500"/> Duration (Days)</label>
              <input 
                required
                type="number" 
                min="1" max="14"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-brand-500 focus:ring-4 focus:ring-brand-50 transition-all"
                value={formData.duration}
                onChange={e => setFormData({...formData, duration: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2"><Users className="w-4 h-4 text-brand-500"/> Travelers</label>
              <select 
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-brand-500 focus:ring-4 focus:ring-brand-50 transition-all bg-white"
                value={formData.travelers}
                onChange={e => setFormData({...formData, travelers: e.target.value})}
              >
                <option>Solo</option>
                <option>Couple</option>
                <option>Friends</option>
                <option>Family with Kids</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2"><Wallet className="w-4 h-4 text-brand-500"/> Budget</label>
              <div className="grid grid-cols-3 gap-2">
                {['Budget', 'Moderate', 'Luxury'].map(bg => (
                  <button
                    key={bg}
                    type="button"
                    className={`py-2 rounded-lg text-sm font-medium transition-all ${formData.budget === bg ? 'bg-brand-500 text-white shadow-md' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'}`}
                    onClick={() => setFormData({...formData, budget: bg})}
                  >
                    {bg}
                  </button>
                ))}
              </div>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2"><Clock className="w-4 h-4 text-brand-500"/> Pace</label>
              <div className="grid grid-cols-3 gap-2">
                {['Relaxed', 'Moderate', 'Intense'].map(pace => (
                  <button
                    key={pace}
                    type="button"
                    className={`py-2 rounded-lg text-sm font-medium transition-all ${formData.pace === pace ? 'bg-brand-500 text-white shadow-md' : 'bg-gray-50 text-gray-600 hover:bg-gray-100'}`}
                    onClick={() => setFormData({...formData, pace: pace})}
                  >
                    {pace}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 flex items-center gap-2"><Sparkles className="w-4 h-4 text-brand-500"/> Special Preferences</label>
            <textarea 
              placeholder="e.g. Must include vegetarian food, love art museums, avoid strenuous hikes..." 
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:outline-brand-500 focus:ring-4 focus:ring-brand-50 transition-all resize-none h-24"
              value={formData.preferences}
              onChange={e => setFormData({...formData, preferences: e.target.value})}
            />
          </div>

          <button type="submit" className="w-full py-4 bg-gray-900 text-white rounded-xl font-medium hover:bg-gray-800 transition-all flex items-center justify-center gap-2 active:scale-[0.98]">
            <Sparkles className="w-5 h-5"/> Generate Magic Itinerary
          </button>
        </form>
      </div>
    </motion.div>
  );
}

function LoadingStep({ status }: { status: string }) {
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex-1 flex flex-col items-center justify-center p-6 w-full max-w-xl mx-auto"
    >
      <div className="relative">
        <div className="absolute inset-0 bg-brand-100 blur-2xl rounded-full animate-pulse"></div>
        <div className="bg-white p-6 rounded-full relative shadow-xl shadow-brand-100 flex items-center justify-center">
           <Map className="w-10 h-10 text-brand-500 animate-bounce" />
        </div>
      </div>
      <h2 className="mt-8 text-2xl font-display font-medium text-gray-900">Agent Stack Running...</h2>
      <p className="text-gray-500 mt-2 font-medium bg-gray-50 px-4 py-2 rounded-full text-sm inline-flex items-center gap-2 border border-gray-100">
        <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
        {status}
      </p>
    </motion.div>
  );
}

function ItineraryStep({ itinerary, chatInput, setChatInput, chatHistory, isModifying, onModify, configApiKey }: any) {
  const [copied, setCopied] = useState(false);
  const [localGuide, setLocalGuide] = useState<any>(null);
  const [isGuideLoading, setIsGuideLoading] = useState(false);

  const fetchGuide = async () => {
    if (localGuide || isGuideLoading) return;
    setIsGuideLoading(true);
    try {
      const guide = await generateLocalGuide(itinerary.destination, configApiKey || undefined);
      setLocalGuide(guide);
    } catch (err) {
      console.error(err);
      alert("Failed to load local guide.");
    } finally {
      setIsGuideLoading(false);
    }
  };

  const copyToClipboard = () => {
    let text = `# ${itinerary.title}\n${itinerary.summary}\n\nBudget: ${itinerary.budgetEstimate}\n\n`;
    itinerary.days.forEach((day: any) => {
      text += `## Day ${day.dayNumber}: ${day.theme}\n`;
      day.activities.forEach((act: any) => {
        text += `- **${act.time}**: ${act.title} at ${act.location} (*${act.costEstimate}*)\n  ${act.description}\n`;
      });
      text += `\n`;
    });
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="w-full max-w-7xl mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6"
    >
      {/* Itinerary Column */}
      <div className="lg:col-span-2 space-y-6">
        <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-gray-100 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 z-10">
            <button 
              onClick={copyToClipboard}
              className="bg-white/80 backdrop-blur-sm px-4 py-2 rounded-lg shadow-sm border border-gray-100 text-sm font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-2 transition-all"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
              {copied ? "Copied!" : "Export"}
            </button>
          </div>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-50 text-brand-600 font-medium text-xs mb-3">
                <MapPin className="w-3.5 h-3.5" />
                {itinerary.destination}
              </div>
              <h2 className="text-3xl md:text-4xl font-display font-bold text-gray-900 pr-24">{itinerary.title}</h2>
            </div>
            <div className="flex items-center gap-4 text-sm text-gray-500 bg-gray-50 px-4 py-2 rounded-xl">
              <span className="flex items-center gap-1.5"><Wallet className="w-4 h-4"/> {itinerary.budgetEstimate}</span>
            </div>
          </div>
          <p className="text-gray-600 text-lg">{itinerary.summary}</p>
          
          <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
            {itinerary.packingTips?.map((tip: string, i: number) => (
               <div key={i} className="flex-shrink-0 flex items-center gap-2 bg-gray-50 text-gray-700 px-3 py-1.5 rounded-lg text-sm border border-gray-100">
                 <CheckCircle2 className="w-4 h-4 text-brand-500"/>
                 {tip}
               </div>
            ))}
          </div>

          <div className="mt-6 pt-6 border-t border-gray-100">
            {!localGuide ? (
              <button 
                onClick={fetchGuide}
                disabled={isGuideLoading}
                className="w-full flex items-center justify-center gap-2 py-3 bg-brand-50 text-brand-600 rounded-xl font-medium hover:bg-brand-100 transition-colors disabled:opacity-50"
              >
                {isGuideLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Globe className="w-5 h-5" />}
                {isGuideLoading ? "Generating AI Guide..." : "Generate AI Local Guide & Customs"}
              </button>
            ) : (
              <div className="bg-gray-50 rounded-2xl p-6 border border-gray-100">
                <h3 className="font-display font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-brand-500"/> AI Local Insights
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-1.5"><MessageSquare className="w-4 h-4 text-gray-500"/> Key Phrases</h4>
                    <div className="space-y-3">
                      {localGuide.phrases?.map((p: any, i: number) => (
                        <div key={i} className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 text-sm">
                          <div className="font-medium text-gray-900">{p.phrase} <span className="text-gray-400 font-normal ml-1">({p.pronunciation})</span></div>
                          <div className="text-gray-500 mt-1">{p.meaning}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-1.5"><Info className="w-4 h-4 text-gray-500"/> Local Etiquette</h4>
                      <ul className="text-sm text-gray-600 space-y-2">
                        {localGuide.etiquettes?.map((e: string, i: number) => (
                          <li key={i} className="flex gap-2"><span className="text-brand-500 mt-0.5">•</span> <span>{e}</span></li>
                        ))}
                      </ul>
                    </div>
                    <div className="bg-brand-50/50 p-4 rounded-xl border border-brand-100">
                       <h4 className="text-sm font-semibold text-gray-900 mb-1 flex items-center gap-1.5"><Wallet className="w-4 h-4 text-brand-500"/> Currency & Tips</h4>
                       <p className="text-sm text-gray-700">{localGuide.currencyTip}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          {itinerary.days.map((day: any) => (
            <div key={day.dayNumber} className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="bg-brand-50/50 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <h3 className="font-display font-semibold text-lg text-gray-900">Day {day.dayNumber}</h3>
                <span className="text-brand-600 font-medium text-sm bg-white px-3 py-1 rounded-full shadow-sm">{day.theme}</span>
              </div>
              <div className="p-6">
                <div className="relative border-l-2 border-gray-100 ml-3 space-y-8">
                  {day.activities.map((act: any, i: number) => (
                    <div key={i} className="relative pl-6">
                      <div className="absolute w-3 h-3 bg-brand-500 rounded-full -left-[7px] top-1.5 ring-4 ring-white"></div>
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-medium text-gray-500 mb-1">
                            <Clock className="w-3.5 h-3.5"/> {act.time}
                          </div>
                          <h4 className="text-base font-semibold text-gray-900">{act.title}</h4>
                          <p className="text-sm text-gray-600 mt-1">{act.description}</p>
                        </div>
                        <div className="flex flex-row md:flex-col gap-3 md:gap-1 mt-2 md:mt-0 text-xs text-gray-500 md:text-right md:min-w-[120px]">
                          <span className="flex items-center md:justify-end gap-1"><MapPin className="w-3.5 h-3.5"/> {act.location}</span>
                          <span className="flex items-center md:justify-end gap-1"><Wallet className="w-3.5 h-3.5"/> {act.costEstimate}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Experience Engine Agent Column */}
      <div className="lg:col-span-1">
        <div className="bg-white rounded-3xl shadow-sm border border-gray-100 flex flex-col h-[600px] sticky top-24">
          <div className="p-4 border-b border-gray-100 flex items-center gap-3">
            <div className="bg-gray-900 p-2 rounded-xl text-white">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-semibold text-gray-900 text-sm">Experience Engine</h3>
              <p className="text-xs text-brand-600 font-medium">Listening for live updates</p>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50/50">
            <div className="flex justify-start">
               <div className="bg-white border border-gray-100 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm text-sm text-gray-700 max-w-[85%]">
                 Here is your initial itinerary! Read it over. If you want to change anything (e.g. "swap the museum for a beach", "make dinners cheaper"), just tell me below.
               </div>
            </div>
            
            {chatHistory.map((msg: any, i: number) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`rounded-2xl px-4 py-3 text-sm max-w-[85%] ${
                  msg.role === 'user' 
                    ? 'bg-gray-900 text-white rounded-tr-sm shadow-md' 
                    : 'bg-white border border-gray-100 text-gray-700 rounded-tl-sm shadow-sm'
                }`}>
                  {msg.text}
                </div>
              </div>
            ))}
            
            {isModifying && (
               <div className="flex justify-start">
                 <div className="bg-white border border-gray-100 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm text-sm text-gray-500 max-w-[85%] flex items-center gap-2">
                   <Loader2 className="w-4 h-4 animate-spin" /> Rethinking plans...
                 </div>
               </div>
            )}
          </div>

          <div className="p-4 bg-white border-t border-gray-100 rounded-b-3xl">
            <form onSubmit={onModify} className="relative">
              <input 
                type="text" 
                placeholder="Ask to change the itinerary..." 
                className="w-full pl-4 pr-12 py-3 bg-gray-50 rounded-xl border border-gray-200 focus:outline-brand-500 text-sm transition-all"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={isModifying}
              />
              <button 
                type="submit" 
                disabled={isModifying || !chatInput.trim()}
                className="absolute right-2 top-2 p-1.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

