import React from 'react';
import Svg, { 
  Defs, 
  LinearGradient, 
  Stop, 
  Path, 
  Rect, 
  Circle, 
  Polyline, 
  Line, 
  G, 
  ClipPath 
} from 'react-native-svg';

interface LogoProps {
  size?: number;
}

export const Logo: React.FC<LogoProps> = ({ size = 100 }) => {
  const scale = size / 200;
  
  return (
    <Svg 
      width={size} 
      height={size} 
      viewBox="0 0 200 200"
    >
      <Defs>
        <LinearGradient id="pageGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#1a73e8" stopOpacity={1} />
          <Stop offset="100%" stopColor="#0d47a1" stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id="shadowGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#0d47a1" stopOpacity={0.4} />
          <Stop offset="100%" stopColor="#000033" stopOpacity={0.15} />
        </LinearGradient>
        <LinearGradient id="checkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#00c853" />
          <Stop offset="100%" stopColor="#00897b" />
        </LinearGradient>
        <ClipPath id="pageClip">
          <Path d="M40,20 L135,20 L160,47 L160,175 L40,175 Z" />
        </ClipPath>
      </Defs>

      {/* Page shadow */}
      <Path 
        d="M45,26 L140,26 L165,53 L165,181 L45,181 Z" 
        fill="url(#shadowGrad)" 
      />

      {/* Main page body */}
      <Path 
        d="M40,20 L135,20 L160,47 L160,175 L40,175 Z" 
        fill="url(#pageGrad)" 
      />

      {/* Folded corner highlight */}
      <Path d="M135,20 L135,47 L160,47 Z" fill="rgba(255,255,255,0.13)" />
      <Path d="M135,20 L160,47 L135,47 Z" fill="#1565c0" opacity={0.6} />

      {/* Document lines */}
      <G clipPath="url(#pageClip)" opacity={0.35}>
        <Rect x={55} y={65} width={75} height={5} rx={2.5} fill="white" />
        <Rect x={55} y={80} width={85} height={4} rx={2} fill="white" />
        <Rect x={55} y={92} width={70} height={4} rx={2} fill="white" />
        <Rect x={55} y={104} width={80} height={4} rx={2} fill="white" />
        <Rect x={55} y={136} width={60} height={4} rx={2} fill="white" />
        <Rect x={55} y={148} width={50} height={4} rx={2} fill="white" />
        {/* Currency symbol hint */}
        <Rect x={105} y={136} width={30} height={4} rx={2} fill="white" opacity={0.8} />
        <Rect x={105} y={148} width={30} height={4} rx={2} fill="white" opacity={0.8} />
      </G>

      {/* Divider line */}
      <Line x1={55} y1={125} x2={145} y2={125} stroke="white" strokeWidth={1} opacity={0.25} />

      {/* Green checkmark badge */}
      <Circle cx={148} cy={148} r={28} fill="white" opacity={0.15} />
      <Circle cx={148} cy={148} r={24} fill="url(#checkGrad)" />

      {/* Checkmark */}
      <Polyline
        points="136,148 144,157 161,137"
        fill="none"
        stroke="white"
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export default Logo;
