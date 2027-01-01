import React, { useState, useMemo, useEffect } from 'react';
import { MatchFixture, GameWorldState, NewsItem } from '../../types/game';
import { formatDateJP } from '../../engine/dateEngine';
import {
  generatePostMatchInterviewQuestions,
  generateLocalPressConferenceReport,
  getExternalPressAiAdapter,
  InterviewQuestionItem,
  InterviewChoice,
  LocalPressConferenceReport
} from '../../engine/interviewEngine';
import { MessageSquare, Send, CheckCircle, ThumbsUp, Activity, Sparkles, ChevronRight } from 'lucide-react';
import { useI18n } from '../../i18n/LanguageContext';
import clubPressBackdrop from '../../assets/images/club_press_backdrop_1798029748489.jpg';
import { ManagerPortrait } from '../common/ManagerPortrait';

export interface CompletedInterviewRecord {
  id: string;
  fixtureId: string;
  date: string;
  opponentName: string;
  scoreStr: string;
  qa: Array<{ question: string; answer: string; category?: string }>;
  headline: string;
  trustDelta: number;
  boardDelta: number;
  fanDelta?: number;
}

interface Props {
  fixture: MatchFixture;
  state: GameWorldState;
  onComplete: (
    updatedNews: NewsItem,
    trustDelta: number,
    boardDelta: number,
    interviewRecord?: CompletedInterviewRecord
  ) => void;
  onClose: () => void;
}

export const PressConferenceModal: React.FC<Props> = ({ fixture, state, onComplete, onClose }) => {
  const { language, tx, tr, localizeComp } = useI18n();
  const userClub = state.userClubId ? state.clubs[state.userClubId] : null;
  const isUserHome = fixture.homeClubId === state.userClubId;
  const oppClub = state.clubs[isUserHome ? fixture.awayClubId : fixture.homeClubId];

  const userScore = isUserHome ? (fixture.homeScore ?? 0) : (fixture.awayScore ?? 0);
  const oppScore = isUserHome ? (fixture.awayScore ?? 0) : (fixture.homeScore ?? 0);
  const scoreStr = `${userScore}-${oppScore}`;

  const baseQuestions = useMemo(
    () => generatePostMatchInterviewQuestions({ fixture, state, count: 3 }),
    [fixture.id]
  );

  const [questions, setQuestions] = useState<InterviewQuestionItem[]>(baseQuestions);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [managerInput, setManagerInput] = useState('');
  const [qaTranscript, setQaTranscript] = useState<
    Array<{ question: string; answer: string; category: string; trustDelta: number; boardDelta: number }>
  >([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<LocalPressConferenceReport | null>(null);

  // Optional external AI question enrichment: completely disabled unless explicitly opted in & registered
  useEffect(() => {
    setQuestions(baseQuestions);
    const adapter = getExternalPressAiAdapter();
    if (!adapter?.generateQuestions) return;

    let active = true;
    adapter
      .generateQuestions({ fixture, state })
      .then(aiQuestions => {
        if (!active || !Array.isArray(aiQuestions) || aiQuestions.length === 0) return;
        const validAi = aiQuestions.filter(
          q => q?.question && Array.isArray(q.choices) && q.choices.length >= 3
        );
        if (validAi.length === 0) return;
        setQaTranscript(prev => {
          if (prev.length > 0) return prev;
          setQuestions(prevQs => [validAi[0], ...prevQs.slice(1)].slice(0, 3));
          return prev;
        });
      })
      .catch(() => {
        // Silently keep deterministic offline questions
      });

    return () => {
      active = false;
    };
  }, [fixture.id, baseQuestions]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSubmitting, onClose]);

  const activeQuestion = questions[currentQuestionIndex] || questions[0];

  const finalizePressConference = async (
    finalTranscript: Array<{ question: string; answer: string; category: string; trustDelta: number; boardDelta: number }>
  ) => {
    if (finalTranscript.length === 0 || isSubmitting) return;
    setIsSubmitting(true);

    const interviewId = `interview_${fixture.id}_${Date.now()}`;

    try {
      const localReport = generateLocalPressConferenceReport({
        fixture,
        state,
        transcript: finalTranscript
      });

      let finalReport = localReport;
      const adapter = getExternalPressAiAdapter();
      if (adapter?.generateReport) {
        try {
          const ext = await adapter.generateReport({ fixture, state, transcript: finalTranscript });
          if (ext && ext.headline && ext.article) {
            finalReport = {
              ...localReport,
              headline: ext.headline,
              article: ext.article,
              fanReaction: ext.fanReaction || localReport.fanReaction,
              mediaGrade: ext.mediaGrade || localReport.mediaGrade
            };
          }
        } catch {
          // Always fall back safely to local report
        }
      }

      setAnalysisResult(finalReport);

      const qaDigest = finalTranscript
        .map((x, idx) =>
          language === 'ja'
            ? `【Q${idx + 1}: ${x.category}】「${x.answer}」`
            : `[Q${idx + 1}: ${tr(x.category)}] "${tr(x.answer)}"`
        )
        .join(' ');

      const generatedNews: NewsItem = {
        id: `news_press_${Date.now()}`,
        date: state.currentDate,
        headline: finalReport.headline,
        body: `${finalReport.article}\n\n${qaDigest}`,
        category: 'press',
        relatedClubId: userClub?.id,
        importance: 'high'
      };

      const record: CompletedInterviewRecord = {
        id: interviewId,
        fixtureId: fixture.id,
        date: state.currentDate,
        opponentName: oppClub?.name || tx('対戦相手', 'Opponent', 'Rival'),
        scoreStr,
        qa: finalTranscript.map(x => ({ question: x.question, answer: x.answer, category: x.category })),
        headline: generatedNews.headline,
        trustDelta: finalReport.playerTrustDelta,
        boardDelta: finalReport.boardConfidenceDelta,
        fanDelta: finalReport.fanApprovalDelta
      };

      onComplete(generatedNews, finalReport.playerTrustDelta, finalReport.boardConfidenceDelta, record);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAnswerQuestion = (answerText: string, choice?: InterviewChoice) => {
    if (!answerText.trim() || isSubmitting || !activeQuestion) return;

    const entry = {
      question: activeQuestion.question,
      answer: answerText.trim(),
      category: activeQuestion.category,
      trustDelta: choice ? choice.trustDelta : 1,
      boardDelta: choice ? choice.boardDelta : 1
    };

    const nextTranscript = [...qaTranscript, entry];
    setQaTranscript(nextTranscript);
    setManagerInput('');

    if (currentQuestionIndex + 1 < questions.length) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    } else {
      finalizePressConference(nextTranscript);
    }
  };

  const getToneBadge = (tone: InterviewChoice['tone']) => {
    switch (tone) {
      case 'positive':
        return { text: tx('称賛・鼓舞', 'Praise & Inspire', 'Elogio y Ánimo'), cls: 'bg-emerald-500/15 text-emerald-300 border-blue-500/30' };
      case 'tactical':
        return { text: tx('戦術分析', 'Tactical Analysis', 'Análisis Táctico'), cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' };
      case 'protective':
        return { text: tx('選手擁護', 'Protect Players', 'Proteger Jugadores'), cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' };
      case 'ambitious':
        return { text: tx('野心・闘志', 'Ambitious', 'Ambicioso'), cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
      case 'accountable':
        return { text: tx('責任・反省', 'Accountable', 'Autocrítico'), cls: 'bg-slate-500/20 text-slate-300 border-slate-500/30' };
      case 'critical':
        return { text: tx('厳しい注文', 'Demanding', 'Exigente'), cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' };
      default:
        return { text: tx('コメント', 'Comment', 'Comentario'), cls: 'bg-slate-800 text-slate-300 border-white/[0.10]' };
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tx('公式試合後記者会見', 'Post-Match Press Conference', 'Rueda de Prensa Pospartido')}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md"
    >
      <div className="flex min-h-full items-start justify-center p-3 sm:p-6">
        <div className="w-full max-w-2xl bg-[#121926] border border-white/[0.08] rounded-2xl overflow-hidden shadow-2xl my-4 sm:my-8 text-left pb-10">

          {/* Header Hero with Press Room Asset */}
          <div className="relative h-44 sm:h-48 w-full bg-[#0b0f17] overflow-hidden">
            <img
              src={clubPressBackdrop}
              alt=""
              referrerPolicy="no-referrer"
              onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              className="w-full h-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/65 to-transparent" />

            <div className="absolute bottom-3.5 left-4 right-4 sm:left-5 sm:right-5 flex items-end gap-3.5">
              <ManagerPortrait
                manager={state.manager}
                clubColor={userClub?.primaryColor}
                size={96}
                height={112}
                showModeToggle
                className="rounded-xl border border-white/[0.18] shrink-0 shadow-2xl"
              />
              <div className="flex-1 min-w-0 pb-0.5">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 font-mono tracking-wider truncate">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tx('公式記者会見', 'OFFICIAL PRESS CONFERENCE', 'RUEDA DE PRENSA OFICIAL')}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#0b0f17]/85 border border-white/[0.10] text-[11px] font-mono text-slate-200 shrink-0">
                    vs {tr(oppClub?.shortName || oppClub?.name || '')} ({scoreStr})
                  </span>
                </div>
                <h2 className="text-lg sm:text-2xl font-bold text-white font-display leading-tight truncate">
                  {tr(userClub?.name || '')} {tx('公式試合後記者会見', 'Post-Match Press Conference', 'Rueda de Prensa Pospartido')}
                </h2>
                <div className="text-xs text-slate-300 mt-0.5 truncate">
                  {tx(
                    `出席: ${state.manager.name} 監督 · ${formatDateJP(state.currentDate)} · ${fixture.competitionName}`,
                    `Manager: ${state.manager.name} · ${state.currentDate} · ${localizeComp(fixture.competitionName)}`,
                    `Técnico: ${state.manager.name} · ${state.currentDate} · ${localizeComp(fixture.competitionName)}`
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Content Body */}
          <div className="p-5 sm:p-7 space-y-5">
            {!analysisResult ? (
              <>
                {/* Question Progress Indicator */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {questions.map((q, idx) => (
                      <span
                        key={q.id}
                        className={`px-2.5 py-1 rounded-lg font-mono font-bold border ${
                          idx === currentQuestionIndex
                            ? 'bg-blue-600 text-white border-emerald-400'
                            : idx < qaTranscript.length
                              ? 'bg-blue-950/45 text-emerald-300 border-blue-500/40'
                              : 'bg-[#0b0f17] text-slate-500 border-white/[0.08]'
                        }`}
                      >
                        Q{idx + 1} · {tr(q.category)}
                      </span>
                    ))}
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono shrink-0">
                    {tx(`${currentQuestionIndex + 1} / ${questions.length} 問目`, `Question ${currentQuestionIndex + 1} / ${questions.length}`, `Pregunta ${currentQuestionIndex + 1} / ${questions.length}`)}
                  </span>
                </div>

                {/* Previous Answers Summary */}
                {qaTranscript.length > 0 && (
                  <div className="bg-[#0e1420]/65 border border-white/[0.08] rounded-2xl p-3 space-y-1.5">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {tx('これまでの回答ログ', 'Previous Answers Log', 'Respuestas Anteriores')}
                    </div>
                    {qaTranscript.map((item, idx) => (
                      <div key={idx} className="text-[11px] text-slate-300 border-l-2 border-emerald-500/60 pl-2">
                        <span className="text-emerald-400 font-bold">[{tr(item.category)}]</span> "{tr(item.answer)}"
                      </div>
                    ))}
                  </div>
                )}

                {/* Journalist Question Box */}
                {activeQuestion && (
                  <div className="bg-[#0b0f17]/85 border border-blue-500/30 rounded-2xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-emerald-400 uppercase tracking-wider">
                        {tx(`${activeQuestion.reporterRole}からの質問:`, `Question from ${tr(activeQuestion.reporterRole)}:`, `Pregunta de ${tr(activeQuestion.reporterRole)}:`)}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#121926] border border-white/[0.10] text-[10px] text-slate-300 font-bold">
                        {tr(activeQuestion.category)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-white leading-relaxed">
                      "{tr(activeQuestion.question)}"
                    </p>
                  </div>
                )}

                {/* Dynamic Match-Context Choice Buttons (Expanded Stance Options + Impact Previews) */}
                {activeQuestion && (() => {
                  const expandedChoices: InterviewChoice[] = [...activeQuestion.choices];
                  if (expandedChoices.length < 5) {
                    expandedChoices.push({
                      id: `${activeQuestion.id}_media_calm`,
                      label: tx('冷静なメディア対応', 'Calm Media Focus', 'Mensaje Sereno a la Prensa'),
                      text: tx(
                        '感情に流されず、データと映像を分析して次戦へ最善の準備を進める。',
                        'We stay calm, analyze the data and video carefully, and prepare properly for the next match.',
                        'Mantenemos la calma, analizamos los datos y preparamos el próximo partido.'
                      ),
                      tone: 'tactical',
                      trustDelta: 1,
                      boardDelta: 2
                    });
                  }
                  if (expandedChoices.length < 6) {
                    expandedChoices.push({
                      id: `${activeQuestion.id}_media_bold`,
                      label: tx('強気の宣言（士気重視）', 'Bold Rallying Call', 'Declaración Ambiciosa'),
                      text: tx(
                        '我々の目標は常に勝利のみ。ファンに約束する、次の試合は必ず結果を出す。',
                        'Our standard is always victory. I promise the supporters we will deliver a response next match.',
                        'Nuestro objetivo siempre es ganar. Prometo a la afición que responderemos en el próximo partido.'
                      ),
                      tone: 'ambitious',
                      trustDelta: 3,
                      boardDelta: 0
                    });
                  }
                  return (
                    <div>
                      <span className="text-[11px] text-slate-300 block mb-2 font-bold flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                        <span>
                          {tx(
                            `回答スタンスを選択（${expandedChoices.length}択・発言が信頼度/士気/メディア評価とニュースに反映）:`,
                            `Choose Response Stance (${expandedChoices.length} options — impacts trust, morale, media & news):`,
                            `Elige tu postura (${expandedChoices.length} opciones — afecta confianza, moral y prensa):`
                          )}
                        </span>
                      </span>
                      <div className="space-y-2">
                        {expandedChoices.map((choice) => {
                          const badge = getToneBadge(choice.tone);
                          const moraleHint =
                            choice.tone === 'positive' || choice.tone === 'protective' || choice.tone === 'ambitious'
                              ? tx('士気 ↑', 'Morale ↑', 'Moral ↑')
                              : choice.tone === 'critical'
                                ? tx('緊張感 ↑', 'Tension ↑', 'Tensión ↑')
                                : tx('安定', 'Steady', 'Estable');
                          return (
                            <button
                              key={choice.id}
                              type="button"
                              onClick={() => handleAnswerQuestion(choice.text, choice)}
                              disabled={isSubmitting}
                              className="w-full text-left p-3 rounded-xl bg-slate-800/65 hover:bg-slate-800 border border-white/[0.10]/70 hover:border-emerald-500/60 transition-all cursor-pointer space-y-1.5 group"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-bold text-white group-hover:text-emerald-300 flex items-center gap-1.5">
                                  <ChevronRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  <span>{tr(choice.label)}</span>
                                </span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badge.cls}`}>
                                  {badge.text}
                                </span>
                              </div>
                              <p className="text-xs text-slate-300 leading-relaxed pl-5">
                                "{tr(choice.text)}"
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 pl-5 text-[10px] font-mono tabular-nums">
                                <span className={`px-1.5 py-0.5 rounded border ${
                                  choice.trustDelta > 0
                                    ? 'bg-emerald-950/60 border-emerald-500/35 text-emerald-300'
                                    : choice.trustDelta < 0
                                      ? 'bg-rose-950/60 border-rose-500/35 text-rose-300'
                                      : 'bg-[#0e1420] border-white/[0.08] text-slate-400'
                                }`}>
                                  {tx('信頼', 'Trust', 'Conf.')} {choice.trustDelta >= 0 ? `+${choice.trustDelta}` : choice.trustDelta}
                                </span>
                                <span className={`px-1.5 py-0.5 rounded border ${
                                  choice.boardDelta > 0
                                    ? 'bg-blue-950/60 border-blue-500/35 text-blue-300'
                                    : choice.boardDelta < 0
                                      ? 'bg-rose-950/60 border-rose-500/35 text-rose-300'
                                      : 'bg-[#0e1420] border-white/[0.08] text-slate-400'
                                }`}>
                                  {tx('理事会', 'Board', 'Dir.')} {choice.boardDelta >= 0 ? `+${choice.boardDelta}` : choice.boardDelta}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-[#0e1420] border border-white/[0.08] text-amber-300">
                                  {moraleHint}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Free-Text Input Area */}
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5 flex items-center justify-between">
                    <span>{tx('または自由記述で直接コメントする', 'Or enter a custom statement', 'O escribe un comentario propio')}</span>
                    <span className="text-[10px] text-emerald-400">{tx('※記事内容と信頼度に反映', '*Affects press coverage & trust', '*Influye en prensa y confianza')}</span>
                  </label>
                  <textarea
                    rows={2}
                    value={managerInput}
                    onChange={e => setManagerInput(e.target.value)}
                    placeholder={tx(
                      '例: 試合終盤まで選手たちがハードワークを貫いてくれた。次節に向けてまた良い準備をしたい。',
                      'e.g., The players worked relentlessly until the final whistle. Now we focus on the next match.',
                      'Ej.: Los jugadores trabajaron duro hasta el final. Ahora toca preparar el próximo partido.'
                    )}
                    className="w-full bg-[#0b0f17] border border-white/[0.08] rounded-2xl p-3 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Footer Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 min-h-[44px] rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold hover:bg-slate-700 cursor-pointer"
                  >
                    {tx('会見をスキップして退室', 'Skip Press Conference', 'Saltar Rueda de Prensa')}
                  </button>

                  <div className="flex items-center gap-2">
                    {qaTranscript.length > 0 && (
                      <button
                        type="button"
                        onClick={() => finalizePressConference(qaTranscript)}
                        disabled={isSubmitting}
                        className="px-4 py-2.5 min-h-[44px] rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/50 text-sky-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isSubmitting
                          ? tx('記事生成中...', 'Publishing...', 'Publicando...')
                          : tx(`ここまでの${qaTranscript.length}問で会見を締める`, `Conclude with ${qaTranscript.length} Answers`, `Cerrar con ${qaTranscript.length} Respuestas`)}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleAnswerQuestion(managerInput)}
                      disabled={!managerInput.trim() || isSubmitting}
                      className="px-5 py-2.5 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md shadow-blue-600/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>
                        {isSubmitting
                          ? tx('会見記事生成中...', 'Publishing...', 'Publicando...')
                          : currentQuestionIndex + 1 < questions.length
                            ? tx('自由コメントで次の質問へ', 'Submit Custom & Next', 'Enviar y Siguiente')
                            : tx('自由コメントで会見完了', 'Submit & Finish', 'Enviar y Finalizar')}
                      </span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* Media Analysis & Newspaper Result Screen */
              <div className="space-y-5 animate-in fade-in">
                <div className="bg-emerald-950/20 border border-blue-500/30 rounded-2xl p-4 text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    {tx(
                      `全${qaTranscript.length}問の記者会見が完了し、各メディアへ記事が配信されました！`,
                      `All ${qaTranscript.length} press questions completed and syndicated to sports media!`,
                      `¡Se completaron ${qaTranscript.length} preguntas y se publicó la crónica en los medios!`
                    )}
                  </span>
                </div>

                {/* Newspaper Clip */}
                <div className="bg-[#0b0f17] border border-white/[0.08] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono border-b border-white/[0.08] pb-2">
                    <span>{tx('フットボール総合スポーツ紙', 'FOOTBALL DAILY NEWSWIRE', 'DIARIO DE FÚTBOL')}</span>
                    <span className="text-emerald-400 font-bold">
                      {tx('メディア評価:', 'Media Grade:', 'Nota de Prensa:')} {analysisResult.mediaGrade}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white leading-snug">
                    {tr(analysisResult.headline)}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                    {tr(analysisResult.article)}
                  </p>
                </div>

                {/* Reactions & Morale Impact */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-[#0b0f17] p-3.5 rounded-xl border border-white/[0.08]">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1">
                      <ThumbsUp className="w-3.5 h-3.5 text-blue-400" />
                      <span>{tx('サポーター・SNSの反応', 'Supporter & SNS Reaction', 'Reacción de la Afición y Redes')}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {tr(analysisResult.fanReaction)}
                    </p>
                  </div>

                  <div className="bg-[#0b0f17] p-3.5 rounded-xl border border-white/[0.08]">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300 mb-1">
                      <Activity className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{tx('クラブ内インパクト', 'Club Internal Impact', 'Impacto en el Club')}</span>
                    </div>
                    <div className="text-xs text-slate-300 space-y-1">
                      <div>
                        {tx('選手からの信頼度:', 'Squad Trust:', 'Confianza del Vestuario:')}{' '}
                        <strong className={`font-mono ${analysisResult.playerTrustDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {analysisResult.playerTrustDelta >= 0 ? `+${analysisResult.playerTrustDelta}` : analysisResult.playerTrustDelta}
                        </strong>
                      </div>
                      <div>
                        {tx('理事会・フロント評価:', 'Board Confidence:', 'Confianza de la Directiva:')}{' '}
                        <strong className={`font-mono ${analysisResult.boardConfidenceDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {analysisResult.boardConfidenceDelta >= 0 ? `+${analysisResult.boardConfidenceDelta}` : analysisResult.boardConfidenceDelta}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="text-right pt-3 border-t border-white/[0.08]">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full sm:w-auto px-8 py-3 min-h-[44px] rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg shadow-blue-600/20 cursor-pointer"
                  >
                    {tx('会見を終了してホームに戻る', 'Finish & Return Home', 'Finalizar y Volver al Inicio')}
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};

