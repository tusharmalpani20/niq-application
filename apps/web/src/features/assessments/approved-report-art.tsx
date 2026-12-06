// Vector artwork extracted from the supplied, approved NIQ report HTML.
import type { ReactNode } from "react";

const illustrations = {
  diagnosis: <svg viewBox={"0 0 22.00 22.00"} width={"22pt"} height={"22.00pt"}>
      <g transform={"translate(0 22.00) scale(1 -1)"}>
        <circle cx={"11.00"} cy={"11.00"} r={"11.00"} fill={"#155d61"} stroke={"none"}/>
        <g transform={"translate(11.000 11.000)"}>
          <g transform={"scale(0.6820 0.6820)"}>
            <rect x={"-6.50"} y={"-9.00"} width={"13.00"} height={"17.00"} rx={"1.80"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <rect x={"-3.00"} y={"6.00"} width={"6.00"} height={"4.00"} rx={"1.20"} fill={"#ffffff"} stroke={"none"}/>
            <path d={"M-3.00 -1.00 L-0.80 -3.40 L3.40 2.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.900"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  therapy: <svg viewBox={"0 0 22.00 22.00"} width={"22pt"} height={"22.00pt"}>
      <g transform={"translate(0 22.00) scale(1 -1)"}>
        <circle cx={"11.00"} cy={"11.00"} r={"11.00"} fill={"#1f7f82"} stroke={"none"}/>
        <g transform={"translate(11.000 11.000)"}>
          <g transform={"scale(0.6820 0.6820)"}>
            <rect x={"-5.20"} y={"0.00"} width={"10.40"} height={"10.00"} rx={"2.20"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"-5.20"} y1={"5.00"} x2={"5.20"} y2={"5.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"0.00"} y1={"0.00"} x2={"0.00"} y2={"-4.20"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <g transform={"translate(0.000 -7.000)"}>
              <g transform={"scale(0.4200 0.4200)"}>
                <path d={"M0.00 9.00 C0.00 9.00 -6.00 1.00 -6.00 -3.50 C-6.00 -7.00 -3.30 -9.00 0.00 -9.00 C3.30 -9.00 6.00 -7.00 6.00 -3.50 C6.00 1.00 0.00 9.00 0.00 9.00 Z"} fill={"#ffffff"} stroke={"none"}/>
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>,
  comorbidity: <svg viewBox={"0 0 22.00 22.00"} width={"22pt"} height={"22.00pt"}>
      <g transform={"translate(0 22.00) scale(1 -1)"}>
        <circle cx={"11.00"} cy={"11.00"} r={"11.00"} fill={"#b8433b"} stroke={"none"}/>
        <g transform={"translate(11.000 11.000)"}>
          <g transform={"scale(0.6820 0.6820)"}>
            <path d={"M0.00 -8.00 C-3.00 -5.50 -9.00 -2.00 -9.00 3.00 C-9.00 6.50 -6.50 8.50 -4.00 8.50 C-2.00 8.50 -0.60 7.40 0.00 6.00 C0.60 7.40 2.00 8.50 4.00 8.50 C6.50 8.50 9.00 6.50 9.00 3.00 C9.00 -2.00 3.00 -5.50 0.00 -8.00 Z"} fill={"#ffffff"} stroke={"none"}/>
          </g>
        </g>
      </g>
    </svg>,
  weight: <svg viewBox={"0 0 19.00 19.00"} width={"19.0pt"} height={"19.00pt"}>
      <g transform={"translate(0 19.00) scale(1 -1)"}>
        <circle cx={"9.50"} cy={"9.50"} r={"9.50"} fill={"#155d61"} stroke={"none"}/>
        <g transform={"translate(9.500 9.500)"}>
          <g transform={"scale(0.5890 0.5890)"}>
            <rect x={"-8.00"} y={"-8.00"} width={"16.00"} height={"16.00"} rx={"3.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <path d={"M-4.50 1.00 C-4.50 6.00 4.50 6.00 4.50 1.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"0.00"} y1={"1.50"} x2={"1.90"} y2={"4.30"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  bmi: <svg viewBox={"0 0 19.00 19.00"} width={"19.0pt"} height={"19.00pt"}>
      <g transform={"translate(0 19.00) scale(1 -1)"}>
        <circle cx={"9.50"} cy={"9.50"} r={"9.50"} fill={"#1f7f82"} stroke={"none"}/>
        <g transform={"translate(9.500 9.500)"}>
          <g transform={"scale(0.5890 0.5890)"}>
            <circle cx={"0.00"} cy={"6.30"} r={"3.00"} fill={"#ffffff"} stroke={"none"}/>
            <path d={"M-5.00 -9.00 L-5.00 0.00 C-5.00 2.50 -3.00 3.50 0.00 3.50 C3.00 3.50 5.00 2.50 5.00 0.00 L5.00 -9.00 Z"} fill={"#ffffff"} stroke={"none"}/>
          </g>
        </g>
      </g>
    </svg>,
  energy: <svg viewBox={"0 0 19.00 19.00"} width={"19.0pt"} height={"19.00pt"}>
      <g transform={"translate(0 19.00) scale(1 -1)"}>
        <circle cx={"9.50"} cy={"9.50"} r={"9.50"} fill={"#d79a2b"} stroke={"none"}/>
        <g transform={"translate(9.500 9.500)"}>
          <g transform={"scale(0.5890 0.5890)"}>
            <path d={"M0.00 9.50 C2.00 5.00 7.00 2.50 7.00 -3.50 C7.00 -7.20 3.80 -9.50 0.00 -9.50 C-3.80 -9.50 -7.00 -7.20 -7.00 -3.50 C-7.00 -0.50 -5.50 1.50 -4.00 2.50 C-3.00 5.00 -1.00 6.00 0.00 9.50 Z"} fill={"#ffffff"} stroke={"none"}/>
            <path d={"M0.00 -1.00 C2.00 -3.00 3.20 -4.50 3.20 -6.00 C3.20 -7.50 1.80 -8.20 0.00 -8.20 C-1.80 -8.20 -3.20 -7.50 -3.20 -6.00 C-3.20 -4.50 -2.00 -3.00 0.00 -1.00 Z"} fill={"#d79a2b"} stroke={"none"}/>
          </g>
        </g>
      </g>
    </svg>,
  protein: <svg viewBox={"0 0 19.00 19.00"} width={"19.0pt"} height={"19.00pt"}>
      <g transform={"translate(0 19.00) scale(1 -1)"}>
        <circle cx={"9.50"} cy={"9.50"} r={"9.50"} fill={"#2f8a57"} stroke={"none"}/>
        <g transform={"translate(9.500 9.500)"}>
          <g transform={"scale(0.5890 0.5890)"}>
            <path d={"M-9.00 0.00 L9.00 0.00 C9.00 -6.50 4.50 -9.00 0.00 -9.00 C-4.50 -9.00 -9.00 -6.50 -9.00 0.00 Z"} fill={"#ffffff"} stroke={"none"}/>
            <circle cx={"-4.00"} cy={"4.00"} r={"2.00"} fill={"#ffffff"} stroke={"none"}/>
            <circle cx={"0.50"} cy={"6.00"} r={"2.00"} fill={"#ffffff"} stroke={"none"}/>
            <circle cx={"4.50"} cy={"3.50"} r={"2.00"} fill={"#ffffff"} stroke={"none"}/>
          </g>
        </g>
      </g>
    </svg>,
  swallow: <svg viewBox={"0 0 22.00 22.00"} width={"22pt"} height={"22.00pt"}>
      <g transform={"translate(0 22.00) scale(1 -1)"}>
        <circle cx={"11.00"} cy={"11.00"} r={"11.00"} fill={"#b8433b"} stroke={"none"}/>
        <g transform={"translate(11.000 11.000)"}>
          <g transform={"scale(0.6820 0.6820)"}>
            <ellipse cx={"0.00"} cy={"4.90"} rx={"3.60"} ry={"4.50"} fill={"#ffffff"} stroke={"none"}/>
            <line x1={"0.00"} y1={"1.00"} x2={"0.00"} y2={"-9.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"2.200"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  priorityHeart: <svg viewBox={"0 0 22.00 22.00"} width={"22pt"} height={"22.00pt"}>
      <g transform={"translate(0 22.00) scale(1 -1)"}>
        <circle cx={"11.00"} cy={"11.00"} r={"11.00"} fill={"#b8433b"} stroke={"none"}/>
        <g transform={"translate(11.000 11.000)"}>
          <g transform={"scale(0.6820 0.6820)"}>
            <path d={"M0.00 -8.00 C-3.00 -5.50 -9.00 -2.00 -9.00 3.00 C-9.00 6.50 -6.50 8.50 -4.00 8.50 C-2.00 8.50 -0.60 7.40 0.00 6.00 C0.60 7.40 2.00 8.50 4.00 8.50 C6.50 8.50 9.00 6.50 9.00 3.00 C9.00 -2.00 3.00 -5.50 0.00 -8.00 Z"} fill={"#ffffff"} stroke={"none"}/>
          </g>
        </g>
      </g>
    </svg>,
  muscle: <svg viewBox={"0 0 22.00 22.00"} width={"22pt"} height={"22.00pt"}>
      <g transform={"translate(0 22.00) scale(1 -1)"}>
        <circle cx={"11.00"} cy={"11.00"} r={"11.00"} fill={"#d79a2b"} stroke={"none"}/>
        <g transform={"translate(11.000 11.000)"}>
          <g transform={"scale(0.6820 0.6820)"}>
            <line x1={"-6.00"} y1={"0.00"} x2={"6.00"} y2={"0.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"2.400"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <rect x={"-9.50"} y={"-5.00"} width={"3.20"} height={"10.00"} rx={"1.00"} fill={"#ffffff"} stroke={"none"}/>
            <rect x={"6.30"} y={"-5.00"} width={"3.20"} height={"10.00"} rx={"1.00"} fill={"#ffffff"} stroke={"none"}/>
            <rect x={"-6.30"} y={"-3.20"} width={"2.20"} height={"6.40"} rx={"0.80"} fill={"#ffffff"} stroke={"none"}/>
            <rect x={"4.10"} y={"-3.20"} width={"2.20"} height={"6.40"} rx={"0.80"} fill={"#ffffff"} stroke={"none"}/>
          </g>
        </g>
      </g>
    </svg>,
  symptom: <svg viewBox={"0 0 22.00 22.00"} width={"22pt"} height={"22.00pt"}>
      <g transform={"translate(0 22.00) scale(1 -1)"}>
        <circle cx={"11.00"} cy={"11.00"} r={"11.00"} fill={"#d79a2b"} stroke={"none"}/>
        <g transform={"translate(11.000 11.000)"}>
          <g transform={"scale(0.6820 0.6820)"}>
            <circle cx={"0.00"} cy={"0.00"} r={"8.30"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.600"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <circle cx={"-3.00"} cy={"2.60"} r={"1.10"} fill={"#ffffff"} stroke={"none"}/>
            <circle cx={"3.00"} cy={"2.60"} r={"1.10"} fill={"#ffffff"} stroke={"none"}/>
            <path d={"M-4.50 -3.60 C-3.00 -1.40 -1.60 -5.60 0.00 -3.60 C1.60 -1.60 3.00 -5.60 4.50 -3.60"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.600"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  diet: <svg viewBox={"0 0 22.00 22.00"} width={"22pt"} height={"22.00pt"}>
      <g transform={"translate(0 22.00) scale(1 -1)"}>
        <circle cx={"11.00"} cy={"11.00"} r={"11.00"} fill={"#5b4a8a"} stroke={"none"}/>
        <g transform={"translate(11.000 11.000)"}>
          <g transform={"scale(0.6820 0.6820)"}>
            <g transform={"rotate(45.000)"}>
              <rect x={"-9.00"} y={"-4.00"} width={"18.00"} height={"8.00"} rx={"4.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
              <path d={"M0.00 4.00 L-5.00 4.00 C-7.20 4.00 -9.00 2.20 -9.00 0.00 C-9.00 -2.20 -7.20 -4.00 -5.00 -4.00 L0.00 -4.00 Z"} fill={"#ffffff"} stroke={"none"}/>
            </g>
          </g>
        </g>
      </g>
    </svg>,
  fluid: <svg viewBox={"0 0 19.00 19.00"} width={"19.0pt"} height={"19.00pt"}>
      <g transform={"translate(0 19.00) scale(1 -1)"}>
        <circle cx={"9.50"} cy={"9.50"} r={"9.50"} fill={"#1f7f82"} stroke={"none"}/>
        <g transform={"translate(9.500 9.500)"}>
          <g transform={"scale(0.5890 0.5890)"}>
            <path d={"M0.00 9.00 C0.00 9.00 -6.00 1.00 -6.00 -3.50 C-6.00 -7.00 -3.30 -9.00 0.00 -9.00 C3.30 -9.00 6.00 -7.00 6.00 -3.50 C6.00 1.00 0.00 9.00 0.00 9.00 Z"} fill={"#ffffff"} stroke={"none"}/>
          </g>
        </g>
      </g>
    </svg>,
  interpretation: <svg viewBox={"0 0 24.00 24.00"} width={"24pt"} height={"24.00pt"}>
      <g transform={"translate(0 24.00) scale(1 -1)"}>
        <circle cx={"12.00"} cy={"12.00"} r={"12.00"} fill={"#155d61"} stroke={"none"}/>
        <g transform={"translate(12.000 12.000)"}>
          <g transform={"scale(0.7440 0.7440)"}>
            <rect x={"-6.50"} y={"-9.00"} width={"13.00"} height={"17.00"} rx={"1.80"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <rect x={"-3.00"} y={"6.00"} width={"6.00"} height={"4.00"} rx={"1.20"} fill={"#ffffff"} stroke={"none"}/>
            <path d={"M-3.00 -1.00 L-0.80 -3.40 L3.40 2.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.900"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  cyclePreparation: <svg viewBox={"0 0 19.00 19.00"} width={"19.0pt"} height={"19.00pt"}>
      <g transform={"translate(0 19.00) scale(1 -1)"}>
        <circle cx={"9.50"} cy={"9.50"} r={"9.50"} fill={"#ffffff"} stroke={"none"}/>
        <g transform={"translate(9.500 9.500)"}>
          <g transform={"scale(0.5890 0.5890)"}>
            <rect x={"-6.50"} y={"-9.00"} width={"13.00"} height={"17.00"} rx={"1.80"} fill={"none"} stroke={"#1f7f82"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <rect x={"-3.00"} y={"6.00"} width={"6.00"} height={"4.00"} rx={"1.20"} fill={"#1f7f82"} stroke={"none"}/>
            <path d={"M-3.00 -1.00 L-0.80 -3.40 L3.40 2.00"} fill={"none"} stroke={"#1f7f82"} strokeWidth={"1.900"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  cycleCumulative: <svg viewBox="0 0 19 19" width="19pt" height="19pt">
      <circle cx="9.5" cy="9.5" r="9.5" fill="#ffffff"/>
      <path d="M15.8 7.8a6.5 6.5 0 1 0 0 3.4 M15.8 4.4v3.4h-3.4 M9.5 6.3v3.2l2.3 1.5"
        fill="none" stroke="#1f7f82" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>,
  cycleHotZone: <svg viewBox={"0 0 19.00 19.00"} width={"19.0pt"} height={"19.00pt"}>
      <g transform={"translate(0 19.00) scale(1 -1)"}>
        <circle cx={"9.50"} cy={"9.50"} r={"9.50"} fill={"#ffffff"} stroke={"none"}/>
        <g transform={"translate(9.500 9.500)"}>
          <g transform={"scale(0.5890 0.5890)"}>
            <path d={"M-8.50 -6.50 L8.50 -6.50 L0.00 8.50 Z"} fill={"none"} stroke={"#b8433b"} strokeWidth={"1.600"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"0.00"} y1={"3.20"} x2={"0.00"} y2={"-1.40"} fill={"none"} stroke={"#b8433b"} strokeWidth={"1.900"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <circle cx={"0.00"} cy={"-4.00"} r={"0.95"} fill={"#b8433b"} stroke={"none"}/>
          </g>
        </g>
      </g>
    </svg>,
  cycleNadir: <svg viewBox={"0 0 19.00 19.00"} width={"19.0pt"} height={"19.00pt"}>
      <g transform={"translate(0 19.00) scale(1 -1)"}>
        <circle cx={"9.50"} cy={"9.50"} r={"9.50"} fill={"#ffffff"} stroke={"none"}/>
        <g transform={"translate(9.500 9.500)"}>
          <g transform={"scale(0.5890 0.5890)"}>
            <circle cx={"0.00"} cy={"-5.50"} r={"3.50"} fill={"#5b4a8a"} stroke={"none"}/>
            <rect x={"-1.80"} y={"-4.00"} width={"3.60"} height={"13.00"} rx={"1.80"} fill={"none"} stroke={"#5b4a8a"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"0.00"} y1={"-5.00"} x2={"0.00"} y2={"3.50"} fill={"none"} stroke={"#5b4a8a"} strokeWidth={"1.800"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"3.60"} y1={"6.00"} x2={"5.80"} y2={"6.00"} fill={"none"} stroke={"#5b4a8a"} strokeWidth={"1.200"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"3.60"} y1={"3.00"} x2={"5.80"} y2={"3.00"} fill={"none"} stroke={"#5b4a8a"} strokeWidth={"1.200"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  groupAmber: <svg viewBox={"0 0 17.00 17.00"} width={"17.0pt"} height={"17.00pt"}>
      <g transform={"translate(0 17.00) scale(1 -1)"}>
        <circle cx={"8.50"} cy={"8.50"} r={"8.50"} fill={"#8a5a0c"} stroke={"none"}/>
        <g transform={"translate(8.500 8.500)"}>
          <g transform={"scale(0.5270 0.5270)"}>
            <path d={"M-8.00 -8.00 C-8.00 2.00 -2.00 9.00 8.00 8.00 C8.00 -2.00 2.00 -8.00 -8.00 -8.00 Z"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"-8.00"} y1={"-8.00"} x2={"2.00"} y2={"2.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  groupTeal: <svg viewBox={"0 0 17.00 17.00"} width={"17.0pt"} height={"17.00pt"}>
      <g transform={"translate(0 17.00) scale(1 -1)"}>
        <circle cx={"8.50"} cy={"8.50"} r={"8.50"} fill={"#155d61"} stroke={"none"}/>
        <g transform={"translate(8.500 8.500)"}>
          <g transform={"scale(0.5270 0.5270)"}>
            <rect x={"-5.20"} y={"0.00"} width={"10.40"} height={"10.00"} rx={"2.20"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"-5.20"} y1={"5.00"} x2={"5.20"} y2={"5.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"0.00"} y1={"0.00"} x2={"0.00"} y2={"-4.20"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <g transform={"translate(0.000 -7.000)"}>
              <g transform={"scale(0.4200 0.4200)"}>
                <path d={"M0.00 9.00 C0.00 9.00 -6.00 1.00 -6.00 -3.50 C-6.00 -7.00 -3.30 -9.00 0.00 -9.00 C3.30 -9.00 6.00 -7.00 6.00 -3.50 C6.00 1.00 0.00 9.00 0.00 9.00 Z"} fill={"#ffffff"} stroke={"none"}/>
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>,
  groupViolet: <svg viewBox={"0 0 17.00 17.00"} width={"17.0pt"} height={"17.00pt"}>
      <g transform={"translate(0 17.00) scale(1 -1)"}>
        <circle cx={"8.50"} cy={"8.50"} r={"8.50"} fill={"#5b4a8a"} stroke={"none"}/>
        <g transform={"translate(8.500 8.500)"}>
          <g transform={"scale(0.5270 0.5270)"}>
            <path d={"M0.00 9.50 L8.00 6.50 L8.00 -1.00 C8.00 -6.00 4.00 -8.50 0.00 -10.00 C-4.00 -8.50 -8.00 -6.00 -8.00 -1.00 L-8.00 6.50 Z"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <path d={"M-3.20 0.00 L-0.80 -2.60 L3.60 2.60"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.900"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  foodAllowed: <svg viewBox={"0 0 19.00 19.00"} width={"19.0pt"} height={"19.00pt"}>
      <g transform={"translate(0 19.00) scale(1 -1)"}>
        <circle cx={"9.50"} cy={"9.50"} r={"9.50"} fill={"#ffffff"} stroke={"none"}/>
        <g transform={"translate(9.500 9.500)"}>
          <g transform={"scale(0.5890 0.5890)"}>
            <path d={"M-6.00 0.00 L-2.00 -4.50 L6.50 5.00"} fill={"none"} stroke={"#2f8a57"} strokeWidth={"2.400"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  foodLimited: <svg viewBox={"0 0 19.00 19.00"} width={"19.0pt"} height={"19.00pt"}>
      <g transform={"translate(0 19.00) scale(1 -1)"}>
        <circle cx={"9.50"} cy={"9.50"} r={"9.50"} fill={"#ffffff"} stroke={"none"}/>
        <g transform={"translate(9.500 9.500)"}>
          <g transform={"scale(0.5890 0.5890)"}>
            <line x1={"-5.00"} y1={"-5.00"} x2={"5.00"} y2={"5.00"} fill={"none"} stroke={"#b8433b"} strokeWidth={"2.400"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"-5.00"} y1={"5.00"} x2={"5.00"} y2={"-5.00"} fill={"none"} stroke={"#b8433b"} strokeWidth={"2.400"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  habitClock: <svg viewBox={"0 0 26.00 26.00"} width={"26pt"} height={"26.00pt"}>
      <g transform={"translate(0 26.00) scale(1 -1)"}>
        <circle cx={"13.00"} cy={"13.00"} r={"13.00"} fill={"#1f7f82"} stroke={"none"}/>
        <g transform={"translate(13.000 13.000)"}>
          <g transform={"scale(0.8060 0.8060)"}>
            <circle cx={"0.00"} cy={"0.00"} r={"8.30"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"0.00"} y1={"0.00"} x2={"0.00"} y2={"5.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"0.00"} y1={"0.00"} x2={"3.60"} y2={"-2.20"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  habitFood: <svg viewBox={"0 0 26.00 26.00"} width={"26pt"} height={"26.00pt"}>
      <g transform={"translate(0 26.00) scale(1 -1)"}>
        <circle cx={"13.00"} cy={"13.00"} r={"13.00"} fill={"#2f8a57"} stroke={"none"}/>
        <g transform={"translate(13.000 13.000)"}>
          <g transform={"scale(0.8060 0.8060)"}>
            <path d={"M-9.00 0.00 L9.00 0.00 C9.00 -6.50 4.50 -9.00 0.00 -9.00 C-4.50 -9.00 -9.00 -6.50 -9.00 0.00 Z"} fill={"#ffffff"} stroke={"none"}/>
            <circle cx={"-4.00"} cy={"4.00"} r={"2.00"} fill={"#ffffff"} stroke={"none"}/>
            <circle cx={"0.50"} cy={"6.00"} r={"2.00"} fill={"#ffffff"} stroke={"none"}/>
            <circle cx={"4.50"} cy={"3.50"} r={"2.00"} fill={"#ffffff"} stroke={"none"}/>
          </g>
        </g>
      </g>
    </svg>,
  habitTexture: <svg viewBox={"0 0 26.00 26.00"} width={"26pt"} height={"26.00pt"}>
      <g transform={"translate(0 26.00) scale(1 -1)"}>
        <circle cx={"13.00"} cy={"13.00"} r={"13.00"} fill={"#d79a2b"} stroke={"none"}/>
        <g transform={"translate(13.000 13.000)"}>
          <g transform={"scale(0.8060 0.8060)"}>
            <ellipse cx={"0.00"} cy={"4.90"} rx={"3.60"} ry={"4.50"} fill={"#ffffff"} stroke={"none"}/>
            <line x1={"0.00"} y1={"1.00"} x2={"0.00"} y2={"-9.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"2.200"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  habitSachet: <svg viewBox={"0 0 26.00 26.00"} width={"26pt"} height={"26.00pt"}>
      <g transform={"translate(0 26.00) scale(1 -1)"}>
        <circle cx={"13.00"} cy={"13.00"} r={"13.00"} fill={"#5b4a8a"} stroke={"none"}/>
        <g transform={"translate(13.000 13.000)"}>
          <g transform={"scale(0.8060 0.8060)"}>
            <rect x={"-5.00"} y={"-9.00"} width={"10.00"} height={"18.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <path d={"M-5.00 6.50 L-3.50 5.00 L-2.00 6.50 L-0.50 5.00 L1.00 6.50 L2.50 5.00 L4.00 6.50 L5.00 5.50"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <g transform={"translate(0.000 -2.000)"}>
              <g transform={"scale(0.5000 0.5000)"}>
                <path d={"M0.00 9.00 C0.00 9.00 -6.00 1.00 -6.00 -3.50 C-6.00 -7.00 -3.30 -9.00 0.00 -9.00 C3.30 -9.00 6.00 -7.00 6.00 -3.50 C6.00 1.00 0.00 9.00 0.00 9.00 Z"} fill={"#ffffff"} stroke={"none"}/>
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>,
  habitMovement: <svg viewBox={"0 0 26.00 26.00"} width={"26pt"} height={"26.00pt"}>
      <g transform={"translate(0 26.00) scale(1 -1)"}>
        <circle cx={"13.00"} cy={"13.00"} r={"13.00"} fill={"#b8433b"} stroke={"none"}/>
        <g transform={"translate(13.000 13.000)"}>
          <g transform={"scale(0.8060 0.8060)"}>
            <circle cx={"1.50"} cy={"7.50"} r={"1.90"} fill={"#ffffff"} stroke={"none"}/>
            <line x1={"1.00"} y1={"5.00"} x2={"0.00"} y2={"-1.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.800"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"0.00"} y1={"-1.00"} x2={"-3.50"} y2={"-8.50"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.800"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <path d={"M0.00 -1.00 L4.50 -4.50 L4.00 -9.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.800"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"1.00"} y1={"4.00"} x2={"-3.50"} y2={"0.50"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.800"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"1.00"} y1={"4.00"} x2={"5.50"} y2={"2.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.800"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  careNausea: <svg viewBox={"0 0 21.00 21.00"} width={"21.0pt"} height={"21.00pt"}>
      <g transform={"translate(0 21.00) scale(1 -1)"}>
        <circle cx={"10.50"} cy={"10.50"} r={"10.50"} fill={"#d79a2b"} stroke={"none"}/>
        <g transform={"translate(10.500 10.500)"}>
          <g transform={"scale(0.6510 0.6510)"}>
            <circle cx={"0.00"} cy={"0.00"} r={"8.30"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.600"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <circle cx={"-3.00"} cy={"2.60"} r={"1.10"} fill={"#ffffff"} stroke={"none"}/>
            <circle cx={"3.00"} cy={"2.60"} r={"1.10"} fill={"#ffffff"} stroke={"none"}/>
            <path d={"M-4.50 -3.60 C-3.00 -1.40 -1.60 -5.60 0.00 -3.60 C1.60 -1.60 3.00 -5.60 4.50 -3.60"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.600"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  careTaste: <svg viewBox={"0 0 21.00 21.00"} width={"21.0pt"} height={"21.00pt"}>
      <g transform={"translate(0 21.00) scale(1 -1)"}>
        <circle cx={"10.50"} cy={"10.50"} r={"10.50"} fill={"#1f7f82"} stroke={"none"}/>
        <g transform={"translate(10.500 10.500)"}>
          <g transform={"scale(0.6510 0.6510)"}>
            <ellipse cx={"0.00"} cy={"4.90"} rx={"3.60"} ry={"4.50"} fill={"#ffffff"} stroke={"none"}/>
            <line x1={"0.00"} y1={"1.00"} x2={"0.00"} y2={"-9.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"2.200"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  careBloat: <svg viewBox={"0 0 21.00 21.00"} width={"21.0pt"} height={"21.00pt"}>
      <g transform={"translate(0 21.00) scale(1 -1)"}>
        <circle cx={"10.50"} cy={"10.50"} r={"10.50"} fill={"#5b4a8a"} stroke={"none"}/>
        <g transform={"translate(10.500 10.500)"}>
          <g transform={"scale(0.6510 0.6510)"}>
            <circle cx={"0.00"} cy={"0.00"} r={"4.40"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"6.30"} y1={"0.00"} x2={"9.20"} y2={"0.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"4.45"} y1={"4.45"} x2={"6.51"} y2={"6.51"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"0.00"} y1={"6.30"} x2={"0.00"} y2={"9.20"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"-4.45"} y1={"4.45"} x2={"-6.51"} y2={"6.51"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"-6.30"} y1={"0.00"} x2={"-9.20"} y2={"0.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"-4.45"} y1={"-4.45"} x2={"-6.51"} y2={"-6.51"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"-0.00"} y1={"-6.30"} x2={"-0.00"} y2={"-9.20"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"4.45"} y1={"-4.45"} x2={"6.51"} y2={"-6.51"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  careSwallow: <svg viewBox={"0 0 21.00 21.00"} width={"21.0pt"} height={"21.00pt"}>
      <g transform={"translate(0 21.00) scale(1 -1)"}>
        <circle cx={"10.50"} cy={"10.50"} r={"10.50"} fill={"#b8433b"} stroke={"none"}/>
        <g transform={"translate(10.500 10.500)"}>
          <g transform={"scale(0.6510 0.6510)"}>
            <path d={"M-5.50 9.00 L5.50 9.00 L3.80 -9.00 L-3.80 -9.00 Z"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"-4.90"} y1={"1.50"} x2={"4.90"} y2={"1.50"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  careMouth: <svg viewBox={"0 0 21.00 21.00"} width={"21.0pt"} height={"21.00pt"}>
      <g transform={"translate(0 21.00) scale(1 -1)"}>
        <circle cx={"10.50"} cy={"10.50"} r={"10.50"} fill={"#e5736a"} stroke={"none"}/>
        <g transform={"translate(10.500 10.500)"}>
          <g transform={"scale(0.6510 0.6510)"}>
            <path d={"M-8.50 0.00 C-5.00 5.50 -2.00 5.00 0.00 3.00 C2.00 5.00 5.00 5.50 8.50 0.00 C5.00 -6.00 -5.00 -6.00 -8.50 0.00 Z"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <path d={"M-8.50 0.00 C-3.00 -1.20 3.00 -1.20 8.50 0.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  careDigestion: <svg viewBox={"0 0 21.00 21.00"} width={"21.0pt"} height={"21.00pt"}>
      <g transform={"translate(0 21.00) scale(1 -1)"}>
        <circle cx={"10.50"} cy={"10.50"} r={"10.50"} fill={"#2f8a57"} stroke={"none"}/>
        <g transform={"translate(10.500 10.500)"}>
          <g transform={"scale(0.6510 0.6510)"}>
            <path d={"M0.00 9.00 C0.00 9.00 -6.00 1.00 -6.00 -3.50 C-6.00 -7.00 -3.30 -9.00 0.00 -9.00 C3.30 -9.00 6.00 -7.00 6.00 -3.50 C6.00 1.00 0.00 9.00 0.00 9.00 Z"} fill={"#ffffff"} stroke={"none"}/>
          </g>
        </g>
      </g>
    </svg>,
  warning: <svg viewBox={"0 0 19.00 19.00"} width={"19.0pt"} height={"19.00pt"}>
      <g transform={"translate(0 19.00) scale(1 -1)"}>
        <circle cx={"9.50"} cy={"9.50"} r={"9.50"} fill={"#b8433b"} stroke={"none"}/>
        <g transform={"translate(9.500 9.500)"}>
          <g transform={"scale(0.5890 0.5890)"}>
            <circle cx={"0.00"} cy={"-5.50"} r={"3.50"} fill={"#ffffff"} stroke={"none"}/>
            <rect x={"-1.80"} y={"-4.00"} width={"3.60"} height={"13.00"} rx={"1.80"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"0.00"} y1={"-5.00"} x2={"0.00"} y2={"3.50"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.800"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"3.60"} y1={"6.00"} x2={"5.80"} y2={"6.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.200"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <line x1={"3.60"} y1={"3.00"} x2={"5.80"} y2={"3.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.200"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  team: <svg viewBox={"0 0 24.00 24.00"} width={"24pt"} height={"24.00pt"}>
      <g transform={"translate(0 24.00) scale(1 -1)"}>
        <circle cx={"12.00"} cy={"12.00"} r={"12.00"} fill={"#155d61"} stroke={"none"}/>
        <g transform={"translate(12.000 12.000)"}>
          <g transform={"scale(0.7440 0.7440)"}>
            <circle cx={"0.00"} cy={"4.50"} r={"3.40"} fill={"#ffffff"} stroke={"none"}/>
            <path d={"M-8.00 -8.00 C-8.00 -2.00 -4.00 0.00 0.00 0.00 C4.00 0.00 8.00 -2.00 8.00 -8.00 Z"} fill={"#ffffff"} stroke={"none"}/>
          </g>
        </g>
      </g>
    </svg>,
  log: <svg viewBox={"0 0 24.00 24.00"} width={"24pt"} height={"24.00pt"}>
      <g transform={"translate(0 24.00) scale(1 -1)"}>
        <circle cx={"12.00"} cy={"12.00"} r={"12.00"} fill={"#1f7f82"} stroke={"none"}/>
        <g transform={"translate(12.000 12.000)"}>
          <g transform={"scale(0.7440 0.7440)"}>
            <rect x={"-6.50"} y={"-9.00"} width={"13.00"} height={"17.00"} rx={"1.80"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <rect x={"-3.00"} y={"6.00"} width={"6.00"} height={"4.00"} rx={"1.20"} fill={"#ffffff"} stroke={"none"}/>
            <path d={"M-3.00 -1.00 L-0.80 -3.40 L3.40 2.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.900"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
  disclaimer: <svg viewBox={"0 0 20.00 20.00"} width={"20pt"} height={"20.00pt"}>
      <g transform={"translate(0 20.00) scale(1 -1)"}>
        <circle cx={"10.00"} cy={"10.00"} r={"10.00"} fill={"#0f2a33"} stroke={"none"}/>
        <g transform={"translate(10.000 10.000)"}>
          <g transform={"scale(0.6200 0.6200)"}>
            <circle cx={"0.00"} cy={"0.00"} r={"8.30"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
            <circle cx={"0.00"} cy={"4.40"} r={"1.00"} fill={"#ffffff"} stroke={"none"}/>
            <line x1={"0.00"} y1={"1.20"} x2={"0.00"} y2={"-4.80"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.900"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          </g>
        </g>
      </g>
    </svg>,
} satisfies Record<string, ReactNode>;

export type ApprovedIllustration = keyof typeof illustrations;
export function ReportIcon({ name }: { name: ApprovedIllustration }) {
  return <span className="ic" data-report-icon={name} aria-hidden="true">{illustrations[name]}</span>;
}

export const sectionArt = {
  assess: <g transform={"translate(0 112.00) scale(1 -1)"}>
      <rect x={"0.00"} y={"46.00"} width={"38.00"} height={"4.50"} rx={"2.00"} fill={"#1f7f82"} stroke={"none"}/>
      <path d={"M363.00 4.00 L463.00 4.00 L463.00 4.00 A52.00 52.00 0 0 1 515.00 56.00 L515.00 92.00 L515.00 92.00 A16.00 16.00 0 0 1 499.00 108.00 L399.00 108.00 L399.00 108.00 A52.00 52.00 0 0 1 347.00 56.00 L347.00 20.00 L347.00 20.00 A16.00 16.00 0 0 1 363.00 4.00 Z"} fill={"#1f7f82"} stroke={"none"}/>
      <g transform={"translate(431.000 56.000)"}>
        <g transform={"scale(4.7000 4.7000)"}>
          <rect x={"-6.50"} y={"-9.00"} width={"13.00"} height={"17.00"} rx={"1.80"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <rect x={"-3.00"} y={"6.00"} width={"6.00"} height={"4.00"} rx={"1.20"} fill={"#ffffff"} stroke={"none"}/>
          <path d={"M-3.00 -1.00 L-0.80 -3.40 L3.40 2.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.900"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
        </g>
      </g>
      <circle cx={"343.00"} cy={"100.00"} r={"9.00"} fill={"#0f2a33"} stroke={"none"}/>
      <ellipse cx={"501.00"} cy={"10.00"} rx={"20.00"} ry={"9.00"} fill={"none"} stroke={"#e8ae4f"} strokeWidth={"3.000"} strokeLinecap={"butt"} strokeLinejoin={"miter"}/>
      <circle cx={"361.00"} cy={"10.00"} r={"4.00"} fill={"#e5736a"} stroke={"none"}/>
      <circle cx={"509.00"} cy={"82.00"} r={"3.00"} fill={"#e8ae4f"} stroke={"none"}/>
    </g>,
  anticipate: <g transform={"translate(0 112.00) scale(1 -1)"}>
      <rect x={"0.00"} y={"46.00"} width={"38.00"} height={"4.50"} rx={"2.00"} fill={"#d79a2b"} stroke={"none"}/>
      <path d={"M363.00 4.00 L463.00 4.00 L463.00 4.00 A52.00 52.00 0 0 1 515.00 56.00 L515.00 92.00 L515.00 92.00 A16.00 16.00 0 0 1 499.00 108.00 L399.00 108.00 L399.00 108.00 A52.00 52.00 0 0 1 347.00 56.00 L347.00 20.00 L347.00 20.00 A16.00 16.00 0 0 1 363.00 4.00 Z"} fill={"#d79a2b"} stroke={"none"}/>
      <g transform={"translate(431.000 56.000)"}>
        <g transform={"scale(4.7000 4.7000)"}>
          <rect x={"-8.00"} y={"-8.00"} width={"16.00"} height={"15.00"} rx={"2.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <rect x={"-8.00"} y={"3.00"} width={"16.00"} height={"4.00"} fill={"#ffffff"} stroke={"none"}/>
          <line x1={"-4.00"} y1={"5.50"} x2={"-4.00"} y2={"9.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <line x1={"4.00"} y1={"5.50"} x2={"4.00"} y2={"9.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <rect x={"-5.00"} y={"-2.00"} width={"2.00"} height={"2.00"} fill={"#ffffff"} stroke={"none"}/>
          <rect x={"-1.00"} y={"-2.00"} width={"2.00"} height={"2.00"} fill={"#ffffff"} stroke={"none"}/>
          <rect x={"3.00"} y={"-2.00"} width={"2.00"} height={"2.00"} fill={"#ffffff"} stroke={"none"}/>
          <rect x={"-5.00"} y={"-6.00"} width={"2.00"} height={"2.00"} fill={"#ffffff"} stroke={"none"}/>
          <rect x={"-1.00"} y={"-6.00"} width={"2.00"} height={"2.00"} fill={"#ffffff"} stroke={"none"}/>
        </g>
      </g>
      <circle cx={"343.00"} cy={"100.00"} r={"9.00"} fill={"#0f2a33"} stroke={"none"}/>
      <ellipse cx={"501.00"} cy={"10.00"} rx={"20.00"} ry={"9.00"} fill={"none"} stroke={"#e8ae4f"} strokeWidth={"3.000"} strokeLinecap={"butt"} strokeLinejoin={"miter"}/>
      <circle cx={"361.00"} cy={"10.00"} r={"4.00"} fill={"#e5736a"} stroke={"none"}/>
      <circle cx={"509.00"} cy={"82.00"} r={"3.00"} fill={"#e8ae4f"} stroke={"none"}/>
    </g>,
  act: <g transform={"translate(0 112.00) scale(1 -1)"}>
      <rect x={"0.00"} y={"46.00"} width={"38.00"} height={"4.50"} rx={"2.00"} fill={"#2f8a57"} stroke={"none"}/>
      <path d={"M363.00 4.00 L463.00 4.00 L463.00 4.00 A52.00 52.00 0 0 1 515.00 56.00 L515.00 92.00 L515.00 92.00 A16.00 16.00 0 0 1 499.00 108.00 L399.00 108.00 L399.00 108.00 A52.00 52.00 0 0 1 347.00 56.00 L347.00 20.00 L347.00 20.00 A16.00 16.00 0 0 1 363.00 4.00 Z"} fill={"#2f8a57"} stroke={"none"}/>
      <g transform={"translate(431.000 56.000)"}>
        <g transform={"scale(4.7000 4.7000)"}>
          <circle cx={"0.00"} cy={"0.00"} r={"5.80"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <circle cx={"0.00"} cy={"0.00"} r={"3.20"} fill={"none"} stroke={"#ffffff"} strokeWidth={"0.900"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <line x1={"-9.20"} y1={"-9.00"} x2={"-9.20"} y2={"9.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <line x1={"-10.20"} y1={"9.00"} x2={"-10.20"} y2={"4.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <line x1={"-8.20"} y1={"9.00"} x2={"-8.20"} y2={"4.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <line x1={"9.20"} y1={"-9.00"} x2={"9.20"} y2={"9.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
        </g>
      </g>
      <circle cx={"343.00"} cy={"100.00"} r={"9.00"} fill={"#0f2a33"} stroke={"none"}/>
      <ellipse cx={"501.00"} cy={"10.00"} rx={"20.00"} ry={"9.00"} fill={"none"} stroke={"#e8ae4f"} strokeWidth={"3.000"} strokeLinecap={"butt"} strokeLinejoin={"miter"}/>
      <circle cx={"361.00"} cy={"10.00"} r={"4.00"} fill={"#e5736a"} stroke={"none"}/>
      <circle cx={"509.00"} cy={"82.00"} r={"3.00"} fill={"#e8ae4f"} stroke={"none"}/>
    </g>,
  monitor: <g transform={"translate(0 112.00) scale(1 -1)"}>
      <rect x={"0.00"} y={"46.00"} width={"38.00"} height={"4.50"} rx={"2.00"} fill={"#5b4a8a"} stroke={"none"}/>
      <path d={"M363.00 4.00 L463.00 4.00 L463.00 4.00 A52.00 52.00 0 0 1 515.00 56.00 L515.00 92.00 L515.00 92.00 A16.00 16.00 0 0 1 499.00 108.00 L399.00 108.00 L399.00 108.00 A52.00 52.00 0 0 1 347.00 56.00 L347.00 20.00 L347.00 20.00 A16.00 16.00 0 0 1 363.00 4.00 Z"} fill={"#5b4a8a"} stroke={"none"}/>
      <g transform={"translate(431.000 56.000)"}>
        <g transform={"scale(4.7000 4.7000)"}>
          <path d={"M-9.00 9.00 L-9.00 -8.00 L9.00 -8.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <path d={"M-6.00 -3.00 L-2.00 1.00 L1.00 -2.00 L6.00 5.00"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <circle cx={"6.00"} cy={"5.00"} r={"1.40"} fill={"#ffffff"} stroke={"none"}/>
        </g>
      </g>
      <circle cx={"343.00"} cy={"100.00"} r={"9.00"} fill={"#0f2a33"} stroke={"none"}/>
      <ellipse cx={"501.00"} cy={"10.00"} rx={"20.00"} ry={"9.00"} fill={"none"} stroke={"#e8ae4f"} strokeWidth={"3.000"} strokeLinecap={"butt"} strokeLinejoin={"miter"}/>
      <circle cx={"361.00"} cy={"10.00"} r={"4.00"} fill={"#e5736a"} stroke={"none"}/>
      <circle cx={"509.00"} cy={"82.00"} r={"3.00"} fill={"#e8ae4f"} stroke={"none"}/>
    </g>,
  evidence: <g transform={"translate(0 112.00) scale(1 -1)"}>
      <rect x={"0.00"} y={"46.00"} width={"38.00"} height={"4.50"} rx={"2.00"} fill={"#0f2a33"} stroke={"none"}/>
      <path d={"M363.00 4.00 L463.00 4.00 L463.00 4.00 A52.00 52.00 0 0 1 515.00 56.00 L515.00 92.00 L515.00 92.00 A16.00 16.00 0 0 1 499.00 108.00 L399.00 108.00 L399.00 108.00 A52.00 52.00 0 0 1 347.00 56.00 L347.00 20.00 L347.00 20.00 A16.00 16.00 0 0 1 363.00 4.00 Z"} fill={"#0f2a33"} stroke={"none"}/>
      <g transform={"translate(431.000 56.000)"}>
        <g transform={"scale(4.7000 4.7000)"}>
          <path d={"M0.00 -6.00 C-3.00 -8.00 -7.00 -8.00 -9.50 -7.00 L-9.50 6.00 C-7.00 5.00 -3.00 5.00 0.00 7.00 Z"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
          <path d={"M0.00 -6.00 C3.00 -8.00 7.00 -8.00 9.50 -7.00 L9.50 6.00 C7.00 5.00 3.00 5.00 0.00 7.00 Z"} fill={"none"} stroke={"#ffffff"} strokeWidth={"1.500"} strokeLinecap={"round"} strokeLinejoin={"round"}/>
        </g>
      </g>
      <circle cx={"343.00"} cy={"100.00"} r={"9.00"} fill={"#0f2a33"} stroke={"none"}/>
      <ellipse cx={"501.00"} cy={"10.00"} rx={"20.00"} ry={"9.00"} fill={"none"} stroke={"#e8ae4f"} strokeWidth={"3.000"} strokeLinecap={"butt"} strokeLinejoin={"miter"}/>
      <circle cx={"361.00"} cy={"10.00"} r={"4.00"} fill={"#e5736a"} stroke={"none"}/>
      <circle cx={"509.00"} cy={"82.00"} r={"3.00"} fill={"#e8ae4f"} stroke={"none"}/>
    </g>,
} satisfies Record<string, ReactNode>;
