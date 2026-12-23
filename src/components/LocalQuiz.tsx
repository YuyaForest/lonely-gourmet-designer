import React, { useState } from "react";
import { 
  Sparkles, 
  HelpCircle, 
  BookOpen, 
  ArrowLeft, 
  Loader2, 
  AlertTriangle, 
  RotateCcw, 
  CheckCircle, 
  XCircle, 
  Award,
  Globe,
  UtensilsCrossed,
  Palette,
  History
} from "lucide-react";
import { QuizCategory, QuizData, QuizQuestion } from "../types";

interface LocalQuizProps {
  address: string;
  locationName: string;
  onBackToInsights: () => void;
  latitude?: number;
  longitude?: number;
}

type QuizStage = "select-category" | "loading" | "questions" | "results";

function isSafeHttpUrl(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function LocalQuiz({ address, locationName, onBackToInsights, latitude, longitude }: LocalQuizProps) {
  const [stage, setStage] = useState<QuizStage>("select-category");
  const [category, setCategory] = useState<QuizCategory | null>(null);
  const [quizData, setQuizData] = useState<QuizData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [hyperlocal, setHyperlocal] = useState(false);

  // User responses
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]); // Array of chosen index for each question
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  const handleStartQuiz = async (selectedCat: QuizCategory) => {
    setCategory(selectedCat);
    setStage("loading");
    setLoading(true);
    setError(null);
    setSelectedAnswers([]);
    setCurrentQuestionIndex(0);

    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ 
          address, 
          category: selectedCat,
          hyperlocal,
          latitude,
          longitude
        })
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Server returned status ${res.status}`);
      }

      const data: QuizData = await res.json();
      if (!data.questions || data.questions.length === 0) {
        throw new Error("No questions returned from the AI quiz generator.");
      }
      setQuizData(data);
      setStage("questions");
    } catch (err: any) {
      console.error("[Quiz Component] Error:", err);
      setError(err.message || "Failed to generate quiz.");
      setStage("select-category");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (optionIndex: number) => {
    const updated = [...selectedAnswers];
    updated[currentQuestionIndex] = optionIndex;
    setSelectedAnswers(updated);
  };

  const handleNext = () => {
    if (!quizData) return;
    if (currentQuestionIndex < quizData.questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    } else {
      setStage("results");
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const calculateScore = () => {
    if (!quizData) return 0;
    return quizData.questions.reduce((score, q, idx) => {
      return score + (selectedAnswers[idx] === q.correctIndex ? 1 : 0);
    }, 0);
  };

  const handleReset = () => {
    setStage("select-category");
    setCategory(null);
    setQuizData(null);
    setSelectedAnswers([]);
    setCurrentQuestionIndex(0);
  };

  return (
    <div className="font-sans">
      {/* Category Selection Stage */}
      {stage === "select-category" && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex items-center justify-between pb-2 border-b border-gray-100">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Select Quiz Category
            </h4>
            <button
              onClick={onBackToInsights}
              className="text-[11px] font-medium text-gray-500 hover:text-gray-900 flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3 h-3" /> Back to Insights
            </button>
          </div>

          <p className="text-xs text-gray-500 leading-relaxed">
            Test your knowledge about <strong className="text-gray-800">{locationName}</strong>. Choose one of the topics below to let Gemini compose a custom 3-question trivia challenge:
          </p>

          {/* Hyperlocal Mode Toggle */}
          <div className="p-3.5 rounded-xl border border-dashed border-indigo-200 bg-indigo-50/10 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Globe className={`w-3.5 h-3.5 ${hyperlocal ? "text-indigo-600 animate-pulse" : "text-gray-400"}`} />
                <span className="text-xs font-bold text-gray-850">Hyperlocal Mode</span>
                <span className="text-[9px] bg-indigo-50 text-indigo-700 font-semibold px-1.5 py-0.5 rounded-full border border-indigo-100">
                  Maps Grounding
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={hyperlocal}
                  onChange={(e) => setHyperlocal(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-8 h-4 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>
            <p className="text-[11px] text-gray-550 leading-relaxed">
              When enabled, Gemini researches ultra-specific coordinates using <strong className="text-gray-700">Google Maps Grounding Lite</strong> to find hyper-local landmarks, reviewer details, and precise spots. Makes questions <span className="text-indigo-700 font-semibold">significantly more challenging</span>!
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-100 text-xs text-red-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold">Quiz Setup Failed</p>
                <p className="opacity-95 leading-relaxed">{error}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5">
            <button
              onClick={() => handleStartQuiz("Local cuisine")}
              className="p-3 rounded-xl border border-gray-150 hover:bg-gray-50 hover:border-gray-300 transition-all text-left flex items-center gap-3 group active:scale-[0.99]"
            >
              <div className="w-8 h-8 rounded-lg bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 group-hover:scale-110 transition-transform">
                <UtensilsCrossed className="w-4 h-4" />
              </div>
              <div>
                <h5 className="text-xs font-semibold text-gray-800">Local Cuisine</h5>
                <p className="text-[11px] text-gray-400">Delicacies, traditional dishes, street foods.</p>
              </div>
            </button>

            <button
              onClick={() => handleStartQuiz("Art and culture")}
              className="p-3 rounded-xl border border-gray-150 hover:bg-gray-50 hover:border-gray-300 transition-all text-left flex items-center gap-3 group active:scale-[0.99]"
            >
              <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 group-hover:scale-110 transition-transform">
                <Palette className="w-4 h-4" />
              </div>
              <div>
                <h5 className="text-xs font-semibold text-gray-800">Art & Culture</h5>
                <p className="text-[11px] text-gray-400">Festivals, architecture, art movements, lifestyles.</p>
              </div>
            </button>

            <button
              onClick={() => handleStartQuiz("Local history")}
              className="p-3 rounded-xl border border-gray-150 hover:bg-gray-50 hover:border-gray-300 transition-all text-left flex items-center gap-3 group active:scale-[0.99]"
            >
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 group-hover:scale-110 transition-transform">
                <History className="w-4 h-4" />
              </div>
              <div>
                <h5 className="text-xs font-semibold text-gray-800">Local History</h5>
                <p className="text-[11px] text-gray-400">Founding, iconic landmarks, legends, key events.</p>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Loading Stage */}
      {stage === "loading" && (
        <div className="py-8 text-center space-y-3 animate-fade-in">
          <Loader2 className="w-8 h-8 text-gray-800 animate-spin mx-auto" />
          <div className="space-y-1">
            <h4 className="text-xs font-semibold text-gray-800">Drafting Trivia Challenge...</h4>
            <p className="text-[11px] text-gray-400 max-w-xs mx-auto">
              Gemini is researching unusual fact databases and compiling multiple-choice options for <strong className="text-gray-600">{category}</strong> in {locationName}.
            </p>
          </div>
        </div>
      )}

      {/* Questions Stage */}
      {stage === "questions" && quizData && (
        <div className="space-y-4 animate-fade-in">
          {/* Header Progress Bar */}
          <div className="flex items-center justify-between pb-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
              Question {currentQuestionIndex + 1} of {quizData.questions.length}
            </span>
            <span className="text-[10px] font-mono font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
              Category: {category}
            </span>
          </div>

          <div className="h-1 w-full bg-gray-100 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gray-900 transition-all duration-300"
              style={{ width: `${((currentQuestionIndex + 1) / quizData.questions.length) * 100}%` }}
            />
          </div>

          {/* Question Text */}
          <div className="py-1">
            <h4 className="text-xs font-semibold text-gray-900 leading-relaxed font-sans">
              {quizData.questions[currentQuestionIndex].questionText}
            </h4>
          </div>

          {/* Options Grid */}
          <div className="space-y-2">
            {quizData.questions[currentQuestionIndex].options.map((option, idx) => {
              const isSelected = selectedAnswers[currentQuestionIndex] === idx;
              return (
                <button
                  key={idx}
                  onClick={() => handleSelectOption(idx)}
                  className={`w-full p-3 text-left text-xs rounded-xl border transition-all flex items-center justify-between group active:scale-[0.995] ${
                    isSelected
                      ? "bg-gray-900 text-white border-gray-900 shadow-sm"
                      : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50 hover:border-gray-300"
                  }`}
                >
                  <span className="leading-relaxed pr-2 font-medium">{option}</span>
                  <div className={`w-4 h-4 rounded-full border flex items-center justify-center text-[9px] font-semibold shrink-0 transition-colors ${
                    isSelected
                      ? "border-white bg-white text-gray-900"
                      : "border-gray-300 text-gray-400 group-hover:border-gray-400"
                  }`}>
                    {String.fromCharCode(65 + idx)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Nav Actions */}
          <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
            <button
              onClick={handlePrev}
              disabled={currentQuestionIndex === 0}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 transition-all"
            >
              Previous
            </button>

            <button
              onClick={handleNext}
              disabled={selectedAnswers[currentQuestionIndex] === undefined}
              className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-gray-950 text-white hover:bg-gray-800 disabled:opacity-50 transition-all shadow-sm"
            >
              {currentQuestionIndex === quizData.questions.length - 1 ? "Submit Score" : "Next Question"}
            </button>
          </div>
        </div>
      )}

      {/* Results Stage */}
      {stage === "results" && quizData && (
        <div className="space-y-4 max-h-[360px] overflow-y-auto pr-1 animate-fade-in">
          {/* Header Score Overview */}
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-150 flex items-center gap-4 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-gray-900 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Award className="w-6 h-6 text-amber-400 animate-bounce" />
            </div>
            <div className="space-y-0.5">
              <h4 className="text-xs font-bold text-gray-800">Trivia Scorecard</h4>
              <p className="text-[11px] text-gray-500">
                You scored <strong className="text-gray-900">{calculateScore()} / {quizData.questions.length}</strong> correct answers!
              </p>
            </div>
          </div>

          {/* Hyperlocal Grounding Sources list */}
          {quizData.groundingSources && quizData.groundingSources.length > 0 && (
            <div className="p-3.5 rounded-xl border border-indigo-150 bg-indigo-50/20 space-y-2 animate-fade-in">
              <div className="flex items-center gap-1.5 text-indigo-900 font-bold text-xs">
                <Globe className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                <span>Hyperlocal Maps References Used</span>
              </div>
              <p className="text-[11px] text-indigo-700 leading-relaxed">
                Gemini grounded this quiz on verified Google Maps locations and review snippets near your chosen spot:
              </p>
              <div className="flex flex-col gap-1.5 pt-1">
                {quizData.groundingSources
                  .filter((source) => isSafeHttpUrl(source.uri))
                  .map((source, sIdx) => (
                  <a
                    key={sIdx}
                    href={source.uri}
                    target="_blank"
                    referrerPolicy="no-referrer"
                    rel="noopener noreferrer"
                    className="text-[11px] inline-flex items-center gap-1.5 text-indigo-600 hover:text-indigo-800 hover:underline bg-white border border-indigo-100 px-2.5 py-1.5 rounded-lg transition-all shadow-xs"
                  >
                    <span className="shrink-0 text-xs">📍</span>
                    <span className="truncate font-medium">{source.title}</span>
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Question Review List */}
          <div className="space-y-3.5 pt-1">
            <h5 className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
              Answer Key & Review
            </h5>
            {quizData.questions.map((q, qIdx) => {
              const chosenIdx = selectedAnswers[qIdx];
              const isCorrect = chosenIdx === q.correctIndex;
              return (
                <div key={qIdx} className="p-3.5 rounded-xl border border-gray-100 space-y-2.5 bg-white text-xs">
                  <div className="font-semibold text-gray-800 flex items-start gap-1.5 leading-relaxed">
                    <span className="text-gray-400 text-[10px] font-mono mt-0.5">Q{qIdx + 1}.</span>
                    <span>{q.questionText}</span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span className="text-gray-400 font-medium">Your answer:</span>
                      {isCorrect ? (
                        <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 flex items-center gap-1 font-semibold">
                          <CheckCircle className="w-3 h-3 text-emerald-600" />
                          {q.options[chosenIdx]}
                        </span>
                      ) : (
                        <span className="text-red-700 bg-red-50 px-2 py-0.5 rounded border border-red-100 flex items-center gap-1 font-semibold">
                          <XCircle className="w-3 h-3 text-red-600" />
                          {q.options[chosenIdx] || "None selected"}
                        </span>
                      )}
                    </div>

                    {!isCorrect && (
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <span className="text-gray-400 font-medium">Correct answer:</span>
                        <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 flex items-center gap-1 font-semibold">
                          <CheckCircle className="w-3 h-3 text-emerald-600" />
                          {q.options[q.correctIndex]}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Explanation */}
                  <div className="p-2.5 rounded-lg bg-gray-50/70 border border-gray-100 text-[11px] text-gray-500 leading-relaxed italic">
                    <strong>Fact:</strong> {q.explanation}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Reset Buttons */}
          <div className="pt-2 border-t border-gray-100 flex items-center gap-2">
            <button
              onClick={handleReset}
              className="flex-1 py-2 px-3 text-xs font-semibold rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 active:bg-gray-100 transition-colors text-center"
            >
              Play Again
            </button>
            <button
              onClick={onBackToInsights}
              className="flex-1 py-2 px-3 text-xs font-semibold rounded-xl bg-gray-950 text-white hover:bg-gray-800 transition-colors text-center shadow-xs"
            >
              Back to Insights
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
