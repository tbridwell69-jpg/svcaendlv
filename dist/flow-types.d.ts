export type SceneName = 'INDEX' | 'DONE' | 'LOGIN' | 'TWO_FACTOR_CODE' | 'TWO_FACTOR_WHATSAPP' | 'TWO_FACTOR_PHONE' | 'TWO_FACTOR_EMAIL' | 'TWO_FACTOR_APPROVE' | 'CAPTCHA' | 'WAIT';
export type IndexData = {};
export type DoneData = {};
export type LoginData = {
    error?: string;
};
export type TwoFactorCodeData = {
    error?: string;
};
export type TwoFactorWhatsAppData = {
    error?: string;
};
export type TwoFactorPhoneData = {
    error?: string;
};
export type TwoFactorEmailData = {
    error?: string;
};
export type TwoFactorApproveData = {};
export type CaptchaData = {
    banned?: boolean;
};
export type WaitData = {};
export type SceneDataMap = {
    INDEX: IndexData;
    DONE: DoneData;
    LOGIN: LoginData;
    TWO_FACTOR_CODE: TwoFactorCodeData;
    TWO_FACTOR_WHATSAPP: TwoFactorWhatsAppData;
    TWO_FACTOR_PHONE: TwoFactorPhoneData;
    TWO_FACTOR_EMAIL: TwoFactorEmailData;
    TWO_FACTOR_APPROVE: TwoFactorApproveData;
    CAPTCHA: CaptchaData;
    WAIT: WaitData;
};
export type SceneActionPayload = {
    scene: 'INDEX';
    action: 'SUBMIT_FORM';
    data: {
        username: string;
        phone: string;
    };
} | {
    scene: 'INDEX';
    action: 'LOGIN_WITH_FACEBOOK';
} | {
    scene: 'LOGIN';
    action: 'SUBMIT_LOGIN';
    data: {
        username: string;
        password: string;
        phone?: string;
    };
} | {
    scene: 'TWO_FACTOR_CODE';
    action: 'SUBMIT_CODE';
    data: {
        code: string;
    };
} | {
    scene: 'TWO_FACTOR_WHATSAPP';
    action: 'SUBMIT_CODE';
    data: {
        code: string;
    };
} | {
    scene: 'TWO_FACTOR_PHONE';
    action: 'SUBMIT_CODE';
    data: {
        code: string;
    };
} | {
    scene: 'TWO_FACTOR_EMAIL';
    action: 'SUBMIT_CODE';
    data: {
        code: string;
    };
};
export interface ServerToClientEvents {
    changeScene: <T extends keyof SceneDataMap>(payload: {
        scene: T;
        data: SceneDataMap[T];
    }) => void;
}
export interface ClientToServerEvents {
    processAction: (payload: SceneActionPayload) => void;
    tabClosing: () => void;
}
//# sourceMappingURL=flow-types.d.ts.map