import { ImageResponse } from "next/og";

export async function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "28px",
          background: "linear-gradient(180deg, #F8FAFC 0%, #EFF6FF 100%)",
        }}
      >
        <div
          style={{
            width: "160px",
            height: "160px",
            borderRadius: "38px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)",
            boxShadow: "0 20px 50px rgba(37, 99, 235, 0.28)",
          }}
        >
          <svg
            width="92"
            height="92"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M4 7V5.5C4 4.67 4.67 4 5.5 4H7M17 4H18.5C19.33 4 20 4.67 20 5.5V7M20 17V18.5C20 19.33 19.33 20 18.5 20H17M7 20H5.5C4.67 20 4 19.33 4 18.5V17"
              stroke="#DBEAFE"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="4.5"
              y="7"
              width="15"
              height="10"
              rx="2.6"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <path
              d="M15 11.5H19.5V14.5H15C14.17 14.5 13.5 13.83 13.5 13C13.5 12.17 14.17 11.5 15 11.5Z"
              stroke="#FFFFFF"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <circle cx="15.5" cy="13" r="1.1" fill="#DBEAFE" />
          </svg>
        </div>
        <div
          style={{
            fontSize: "40px",
            fontWeight: 700,
            color: "#0F172A",
            letterSpacing: "-0.02em",
          }}
        >
          Thu chi
        </div>
      </div>
    ),
    {
      width: 1170,
      height: 2532,
    }
  );
}
