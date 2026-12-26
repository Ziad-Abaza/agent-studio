import React from 'react';
import { Composition } from 'remotion';
import { StudioVideo } from './StudioVideo.jsx';

const defaultProps = {
  title: 'Agent Studio',
  channelName: 'Agent Studio',
  ctaText: 'تابعنا للمزيد من المحتوى',
  logoUrl: '',
  audioUrl: '',
  totalDuration: 15,
  fps: 30,
  colors: {
    primary: '#0F172A',
    secondary: '#1E293B',
    accent: '#38BDF8',
    textPrimary: '#F8FAFC',
    textSecondary: '#94A3B8',
    warning: '#F43F5E',
  },
  fonts: {
    arabic: 'Cairo',
    latin: 'JetBrains Mono',
  },
  motionSettings: {
    theme: 'kinetic',
    animationSpeed: 'normal',
    showProgressBar: true,
    showSceneBadge: true,
  },
  renderSettings: {
    showLogo: true,
    burnSubtitles: true,
  },
  scenes: [],
  subtitleCues: [],
};

const computeMetadata = ({ props }) => {
  const fps = Math.min(60, Math.max(15, Number(props.fps) || 30));
  const totalSec = Math.max(3, Number(props.totalDuration) || 15);
  return {
    durationInFrames: Math.max(1, Math.round(totalSec * fps)),
    fps,
  };
};

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="AgentStudioReels"
        component={StudioVideo}
        durationInFrames={450}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={defaultProps}
        calculateMetadata={computeMetadata}
      />
      <Composition
        id="AgentStudioYouTube"
        component={StudioVideo}
        durationInFrames={450}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultProps}
        calculateMetadata={computeMetadata}
      />
    </>
  );
};
