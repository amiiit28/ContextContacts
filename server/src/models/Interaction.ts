import mongoose,{Schema,Types} from "mongoose";
export interface IInteraction{contactId:Types.ObjectId;userId:Types.ObjectId;audioUrl?:string;transcript:string;summary:string;followUpDate?:Date;extracted:{metAt:string;promises:string[];tags:string[]}}
const schema=new Schema<IInteraction>({contactId:{type:Schema.Types.ObjectId,ref:"Contact",required:true,index:true},userId:{type:Schema.Types.ObjectId,ref:"User",required:true,index:true},audioUrl:String,transcript:{type:String,required:true},summary:String,followUpDate:Date,extracted:{metAt:String,promises:[String],tags:[String]}},{timestamps:true});
schema.index({transcript:"text"});
export const Interaction=mongoose.models.Interaction??mongoose.model<IInteraction>("Interaction",schema);
