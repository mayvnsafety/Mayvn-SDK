import axios, { AxiosError, type AxiosResponse, type AxiosRequestConfig } from "axios";

export interface MayvnClientInitOptions {
    api_key: string,
    mayvn_url: string
}

export type AwaitedAwaitableMayvnResponse<T> = {
    body: T | undefined,
    headers: object,
    status: number,
    errorReason: "Unknown" | "Failed Validation" | ""
}

export class AwaitableMayvnResponse<T> {
    protected request: Promise<AxiosResponse>;
    protected errorOnList: ((x: AwaitedAwaitableMayvnResponse<T>) => boolean | Promise<boolean>)[];
    protected postProcessFn: (data?: any) => Promise<T | undefined>;
    
    constructor (req_type: "GET", url: string, data?: any, config?: AxiosRequestConfig) {
        this.request = axios({
            url: url,
            method: req_type,
            data: data,
            ...config
        });
        this.errorOnList = [];
        this.postProcessFn = async (data?: T) => data;
    }

    errorOn(fn: (x: AwaitedAwaitableMayvnResponse<T>) => boolean | Promise<boolean>): AwaitableMayvnResponse<T> {
        this.errorOnList.push(fn);
        return this;
    }

    postProcess(fn: typeof this.postProcessFn): AwaitableMayvnResponse<T> {
        this.postProcessFn = fn;
        return this;
    }

    then(resolve: (data: AwaitedAwaitableMayvnResponse<T>) => void, reject: (err: AwaitedAwaitableMayvnResponse<T>) => void) {
        return this.request.then(async (value) => {
            for (const validationFn of this.errorOnList) {
                let p = validationFn({
                    body: value.data,
                    headers: value.headers,
                    status: value.status,
                    errorReason: ""
                });
                if (p != null && typeof p === "object" && typeof p.then === "function") {
                    p = await p;
                }
                let has_failed: boolean = p as boolean;
                if (has_failed) {
                    reject({
                        body: value.data,
                        status: value.status,
                        headers: value.headers,
                        errorReason: "Failed Validation"
                    });
                    return;
                }
            }

            const new_data = await this.postProcessFn(value.data);

            resolve({
                body: new_data,
                headers: value.headers,
                status: value.status,
                errorReason: ""
            });

        }).catch((reason: AxiosError) => {
            console.error(reason);
            reject({
                body: reason.response?.data,
                status: reason.response?.status,
                headers: reason.response?.headers,
                errorReason: "Unknown"
            } as AwaitedAwaitableMayvnResponse<T>);
        });
    }
}
